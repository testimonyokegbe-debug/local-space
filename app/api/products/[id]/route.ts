import { NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { pool } from "../../../../lib/db";
import { ownsProduct } from "../../../../lib/owner";

type Ctx = { params: Promise<{ id: string }> };

type Row = {
  id: string;
  store_id: number | null;
  name: string;
  price: string;
  quantity: number;
  image: string | null;
  details: string | null;
  description: string | null;
  status: string;
  extra_images: string[] | null;
  delivery: Record<string, unknown> | null;
};

type VariantRow = {
  id: string;
  product_id: string;
  name: string;
  price: string | null;
  quantity: number;
  image: string | null;
  compare_at: string | null;
  weight: string | null;
  attributes: Record<string, string> | null;
};

type VariantInput = {
  name: string;
  price: number | null;
  quantity: number;
  image: string | null;
  compareAt: number | null;
  weight: string | null;
  attributes: Record<string, string>;
};

// sub products go back to the frontend with price/quantity as text,
// and an empty price means "use the product's price"
const toVariant = (r: VariantRow) => ({
  id: r.id,
  name: r.name,
  price: r.price === null ? "" : String(Number(r.price)),
  quantity: String(r.quantity),
  image: r.image,
  compareAt: r.compare_at === null ? "" : String(Number(r.compare_at)),
  weight: r.weight ?? "",
  attributes: r.attributes ?? {},
});

const toProduct = (r: Row, variants: VariantRow[]) => ({
  id: r.id,
  store_id: r.store_id,
  name: r.name,
  price: Number(r.price),
  quantity: r.quantity,
  image: r.image,
  details: r.details ?? "",
  description: r.description ?? "",
  status: r.status,
  extraImages: r.extra_images ?? [],
  delivery: r.delivery ?? {},
  variants: variants.map(toVariant),
});

const notFound = () =>
  NextResponse.json({ error: "Product not found." }, { status: 404 });

const badRequest = (message: string) =>
  NextResponse.json({ error: message }, { status: 400 });

const serverError = (message: string) =>
  NextResponse.json({ error: message }, { status: 500 });

// 22P02 = the id isn't a valid UUID, so treat it as not found
const isBadId = (err: unknown) =>
  (err as { code?: string } | null)?.code === "22P02";

const notAllowed = () =>
  NextResponse.json({ error: "You can't change this store." }, { status: 403 });

const loadVariants = async (productId: string) => {
  const { rows } = await pool.query(
    `SELECT * FROM product_variants
     WHERE product_id = $1
     ORDER BY position, created_at`,
    [productId]
  );

  return rows as VariantRow[];
};

// an empty box becomes null, anything else becomes a number
const optionalNumber = (value: unknown) =>
  value === null || value === undefined || String(value).trim() === ""
    ? null
    : Number(value);

const isBadNumber = (n: number | null) =>
  n !== null && (!Number.isFinite(n) || n < 0);

const parseImages = (input: unknown) =>
  Array.isArray(input) ? input.map(String).slice(0, 7) : [];

// colour, size, scent and the seller's own type, as { name: value }
const parseAttributes = (input: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(input && typeof input === "object" ? input : {})
      .slice(0, 6)
      .map(([key, value]) => [key.slice(0, 40), String(value ?? "").trim().slice(0, 100)])
      .filter(([, value]) => value)
  );

// delivery fees the seller set; an empty box becomes null
const parseDelivery = (input: unknown) => {
  const d = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const fee = (value: unknown) => {
    const n = optionalNumber(value);
    return isBadNumber(n) ? null : n;
  };

  return {
    local: fee(d.local),
    outskirts: fee(d.outskirts),
    interstate: fee(d.interstate),
    pickup: d.pickup === true,
  };
};

// checks the sub products array sent by the seller form
const parseVariants = (
  input: unknown
): { variants: VariantInput[] } | { error: string } => {
  if (!Array.isArray(input)) return { error: "Invalid sub products." };

  if (input.length > 100) return { error: "Too many sub products (max 100)." };

  const variants: VariantInput[] = [];

  for (let i = 0; i < input.length; i++) {
    const v = input[i] ?? {};
    const name = String(v.name ?? "").trim();

    if (!name) return { error: `Enter a name for sub product ${i + 1}.` };

    const quantity = Number(v.quantity);

    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      return { error: `Enter a valid stock number for "${name}".` };
    }

    const price = optionalNumber(v.price);
    const compareAt = optionalNumber(v.compareAt);

    if (isBadNumber(price)) {
      return { error: `Enter a valid price for "${name}".` };
    }

    if (isBadNumber(compareAt)) {
      return { error: `Enter a valid compare-at price for "${name}".` };
    }

    variants.push({
      name,
      price,
      quantity,
      image: v.image ? String(v.image) : null,
      compareAt,
      weight: String(v.weight ?? "").trim() || null,
      attributes: parseAttributes(v.attributes),
    });
  }

  return { variants };
};

// wipes the product's old sub products and saves the new list
const replaceVariants = async (
  client: PoolClient,
  productId: string,
  variants: VariantInput[]
) => {
  await client.query("DELETE FROM product_variants WHERE product_id = $1", [
    productId,
  ]);

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];

    await client.query(
      `INSERT INTO product_variants
         (product_id, name, price, quantity, image, position, compare_at, weight, attributes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [productId, v.name, v.price, v.quantity, v.image, i, v.compareAt, v.weight, JSON.stringify(v.attributes)]
    );
  }
};

// GET /api/products/:id -> one live product
// add ?includeDrafts=1 to load a draft too
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    // only the owner can load a draft
    const includeDrafts =
      new URL(req.url).searchParams.get("includeDrafts") === "1" &&
      (await ownsProduct(id));

    const { rows } = await pool.query(
      `SELECT * FROM products
       WHERE id = $1 AND (status = 'live' OR $2::boolean)`,
      [id, includeDrafts]
    );

    if (rows.length === 0) return notFound();

    const variants = await loadVariants(id);

    return NextResponse.json(toProduct(rows[0], variants));
  } catch (err) {
    if (isBadId(err)) return notFound();
    console.error(err);
    return serverError("Could not load product.");
  }
}

// PUT /api/products/:id -> replace the whole product (edit)
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;

  if (!(await ownsProduct(id))) return notAllowed();

  const body = await req.json().catch(() => null);

  if (!body) return badRequest("Invalid request.");

  // not sent = keep what is already saved
  const status =
    body.status === "draft" || body.status === "live" ? body.status : null;
  const extraImages =
    "extraImages" in body ? parseImages(body.extraImages) : null;

  const delivery =
    "delivery" in body ? JSON.stringify(parseDelivery(body.delivery)) : null;

  const name =
    String(body.name ?? "").trim() ||
    (status === "draft" ? "Untitled product" : "");
  const price = Number(body.price ?? 0);
  let quantity = Number(body.quantity ?? 0);
  const details = String(body.details ?? "").trim();
  const description = String(body.description ?? "").trim();

  if (!name) return badRequest("Enter the product name.");

  if (!Number.isFinite(price) || price < 0) {
    return badRequest("Enter a valid price.");
  }

  // sub products are only touched when the request sends them
  let newVariants: VariantInput[] | null = null;

  if ("variants" in body) {
    const parsed = parseVariants(body.variants);

    if ("error" in parsed) return badRequest(parsed.error);

    newVariants = parsed.variants;
  }

  if (newVariants && newVariants.length > 0) {
    // total stock = sum of the sub products' stock
    quantity = newVariants.reduce((sum, v) => sum + v.quantity, 0);
  } else if (!Number.isSafeInteger(quantity) || quantity < 0) {
    return badRequest("Enter a valid quantity (whole number).");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `UPDATE products
       SET name = $1, price = $2, quantity = $3, image = $4,
           details = $5, description = $6,
           status = COALESCE($7, status),
           extra_images = COALESCE($8::text[], extra_images),
           delivery = COALESCE($9::jsonb, delivery)
       WHERE id = $10
       RETURNING *`,
      [
        name,
        price,
        quantity,
        body.image ? String(body.image) : null,
        details,
        description,
        status,
        extraImages,
        delivery,
        id,
      ]
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return notFound();
    }

    if (newVariants) await replaceVariants(client, id, newVariants);

    await client.query("COMMIT");

    const variants = await loadVariants(id);

    return NextResponse.json(toProduct(rows[0], variants));
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (isBadId(err)) return notFound();
    console.error(err);
    return serverError("Could not update product.");
  } finally {
    client.release();
  }
}

// PATCH /api/products/:id -> change only the fields that were sent
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;

  if (!(await ownsProduct(id))) return notAllowed();

  const body = await req.json().catch(() => null);

  if (!body) return badRequest("Invalid request.");

  const client = await pool.connect();

  try {
    const found = await client.query("SELECT * FROM products WHERE id = $1", [
      id,
    ]);

    if (found.rows.length === 0) return notFound();

    const current = found.rows[0] as Row;

    let name = current.name;
    let price = Number(current.price);
    let quantity = current.quantity;
    let image = current.image;
    let details = current.details ?? "";
    let description = current.description ?? "";
    let status = current.status;
    let extraImages = current.extra_images ?? [];
    let newVariants: VariantInput[] | null = null;

    if ("name" in body) {
      name = String(body.name ?? "").trim();

      if (!name) return badRequest("Enter the product name.");
    }

    if ("price" in body) {
      price = Number(body.price);

      if (!Number.isFinite(price) || price < 0) {
        return badRequest("Enter a valid price.");
      }
    }

    if ("quantity" in body) {
      quantity = Number(body.quantity);

      if (!Number.isSafeInteger(quantity) || quantity < 0) {
        return badRequest("Enter a valid quantity (whole number).");
      }
    }

    if ("image" in body) {
      image = body.image ? String(body.image) : null;
    }

    if ("details" in body) {
      details = String(body.details ?? "").trim();
    }

    if ("description" in body) {
      description = String(body.description ?? "").trim();
    }

    if ("status" in body) {
      if (body.status !== "draft" && body.status !== "live") {
        return badRequest("Invalid status.");
      }

      status = body.status;
    }

    if ("extraImages" in body) {
      extraImages = parseImages(body.extraImages);
    }

    if ("variants" in body) {
      const parsed = parseVariants(body.variants);

      if ("error" in parsed) return badRequest(parsed.error);

      newVariants = parsed.variants;

      if (newVariants.length > 0) {
        quantity = newVariants.reduce((sum, v) => sum + v.quantity, 0);
      }
    }

    await client.query("BEGIN");

    const { rows } = await client.query(
      `UPDATE products
       SET name = $1, price = $2, quantity = $3, image = $4,
           details = $5, description = $6, status = $7, extra_images = $8
       WHERE id = $9
       RETURNING *`,
      [
        name,
        price,
        quantity,
        image,
        details,
        description,
        status,
        extraImages,
        id,
      ]
    );

    if (newVariants) await replaceVariants(client, id, newVariants);

    await client.query("COMMIT");

    const variants = await loadVariants(id);

    return NextResponse.json(toProduct(rows[0], variants));
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (isBadId(err)) return notFound();
    console.error(err);
    return serverError("Could not update product.");
  } finally {
    client.release();
  }
}

// DELETE /api/products/:id -> remove the product (its sub products go with it)
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;

  if (!(await ownsProduct(id))) return notAllowed();

  try {
    const { rowCount } = await pool.query(
      "DELETE FROM products WHERE id = $1",
      [id]
    );

    if (!rowCount) return notFound();

    return NextResponse.json({ message: "Product deleted." });
  } catch (err) {
    if (isBadId(err)) return notFound();
    console.error(err);
    return serverError("Could not delete product.");
  }
}