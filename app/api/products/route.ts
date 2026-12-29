import { NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { pool } from "../../../lib/db";
import { ownsStore } from "../../../lib/owner";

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

// variants go back to the frontend with price/quantity as text,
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

// Postgres sends NUMERIC back as text, so convert price to a number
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

const errCode = (err: unknown) => (err as { code?: string } | null)?.code;

const badRequest = (message: string) =>
  NextResponse.json({ error: message }, { status: 400 });

const notAllowed = () =>
  NextResponse.json({ error: "You can't change this store." }, { status: 403 });

// loads the sub products for a list of products in one query
const attachVariants = async (rows: Row[]) => {
  if (rows.length === 0) return [];

  const { rows: variantRows } = await pool.query(
    `SELECT * FROM product_variants
     WHERE product_id = ANY($1::uuid[])
     ORDER BY position, created_at`,
    [rows.map((r) => r.id)]
  );

  return rows.map((r) =>
    toProduct(
      r,
      (variantRows as VariantRow[]).filter((v) => v.product_id === r.id)
    )
  );
};

// an empty box becomes null, anything else becomes a number
const optionalNumber = (value: unknown) =>
  value === null || value === undefined || String(value).trim() === ""
    ? null
    : Number(value);

const isBadNumber = (n: number | null) =>
  n !== null && (!Number.isFinite(n) || n < 0);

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

const insertVariants = async (
  client: PoolClient,
  productId: string,
  variants: VariantInput[]
) => {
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

// GET /api/products                            -> all live products
// GET /api/products?storeId=3                  -> that store's live products
// GET /api/products?storeId=3&includeDrafts=1  -> live and drafts (catalogue)
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const storeId = params.get("storeId");

  try {
    // only the store's owner gets to see its drafts
    const includeDrafts =
      params.get("includeDrafts") === "1" && (await ownsStore(storeId));

    const { rows } = storeId
      ? await pool.query(
          `SELECT * FROM products
           WHERE store_id = $1 AND (status = 'live' OR $2::boolean)
           ORDER BY created_at DESC`,
          [storeId, includeDrafts]
        )
      : await pool.query(
          "SELECT * FROM products WHERE status = 'live' ORDER BY created_at DESC"
        );

    return NextResponse.json(await attachVariants(rows as Row[]));
  } catch (err) {
    // a storeId that isn't a number just means no products
    if (errCode(err) === "22P02") return NextResponse.json([]);

    console.error(err);
    return NextResponse.json(
      { error: "Could not load products." },
      { status: 500 }
    );
  }
}

// POST /api/products -> add a product or a draft (with its sub products)
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);

  if (!body) return badRequest("Invalid request.");

  const status = body.status === "draft" ? "draft" : "live";
  // a draft can be unfinished, so it gets a placeholder name
  const name =
    String(body.name ?? "").trim() ||
    (status === "draft" ? "Untitled product" : "");
  const price = Number(body.price ?? 0);
  let quantity = Number(body.quantity ?? 0);
  const details = String(body.details ?? "").trim();
  const description = String(body.description ?? "").trim();
  const extraImages = Array.isArray(body.extraImages)
    ? body.extraImages.map(String).slice(0, 7)
    : [];

  if (!name) return badRequest("Enter the product name.");

  if (!Number.isFinite(price) || price < 0) {
    return badRequest("Enter a valid price.");
  }

  let variants: VariantInput[] = [];

  if ("variants" in body) {
    const parsed = parseVariants(body.variants);

    if ("error" in parsed) return badRequest(parsed.error);

    variants = parsed.variants;
  }

  if (variants.length > 0) {
    // total stock = sum of the sub products' stock
    quantity = variants.reduce((sum, v) => sum + v.quantity, 0);
  } else if (!Number.isSafeInteger(quantity) || quantity < 0) {
    return badRequest("Enter a valid quantity (whole number).");
  }

  // you can only add products to your own store
  if (!(await ownsStore(body.store_id))) return notAllowed();

  const storeId = Number(body.store_id);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `INSERT INTO products
         (store_id, name, price, quantity, image, details, description,
          status, extra_images, delivery)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        storeId,
        name,
        price,
        quantity,
        body.image ? String(body.image) : null,
        details,
        description,
        status,
        extraImages,
        JSON.stringify(parseDelivery(body.delivery)),
      ]
    );

    await insertVariants(client, rows[0].id, variants);

    await client.query("COMMIT");

    const [product] = await attachVariants(rows as Row[]);

    return NextResponse.json(product, { status: 201 });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});

    // 23503 = that store_id doesn't exist
    if (errCode(err) === "23503") return badRequest("Store not found.");

    console.error(err);
    return NextResponse.json(
      { error: "Could not add product." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}