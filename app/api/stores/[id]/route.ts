import { NextResponse } from "next/server";
import { pool } from "../../../../lib/db";
import { createClient } from "../../../../lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const { rows } = await pool.query("SELECT * FROM stores WHERE id = $1", [id]);
    if (!rows[0]) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch {
    return NextResponse.json(
      { error: "Could not load the store." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not logged in." }, { status: 401 });
    }

    const b = await req.json();

    const name = String(b.name ?? "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Business name is required." },
        { status: 400 }
      );
    }

    // business names must be unique (ignores capital letters and extra spaces)
    const taken = await pool.query(
      `SELECT 1 FROM stores
       WHERE lower(trim(name)) = lower($1)
         AND owner_id IS DISTINCT FROM (SELECT owner_id FROM stores WHERE id = $2)
       LIMIT 1`,
      [name, id]
    );

    if (taken.rows.length > 0) {
      return NextResponse.json(
        { error: "That business name is already taken. Try another one." },
        { status: 409 }
      );
    }

    const sellerType = b.seller_type ?? null;
    if (sellerType !== null && !["store", "service"].includes(sellerType)) {
      return NextResponse.json(
        { error: "Invalid seller type." },
        { status: 400 }
      );
    }

    const accountNumber = String(b.account_number ?? "").trim();
    if (accountNumber && !/^\d{10}$/.test(accountNumber)) {
      return NextResponse.json(
        { error: "Account number must be 10 digits." },
        { status: 400 }
      );
    }

    const businessMode = b.business_mode === "duo" ? "duo" : "single";

    const { rows } = await pool.query(
      `UPDATE stores SET
        name = $1, description = $2, category = $3, phone = $4, email = $5,
        address = $6, location = $7, logo_url = $8,
        seller_type = $9, country = $10, bank_name = $11, account_number = $12,
        business_mode = $13
       WHERE id = $14 AND owner_id = $15
       RETURNING *`,
      [
        name,
        String(b.description ?? ""),
        String(b.category ?? ""),
        String(b.phone ?? ""),
        String(b.email ?? ""),
        String(b.address ?? ""),
        String(b.location ?? ""),
        b.logo_url ?? null,
        sellerType,
        String(b.country ?? "").trim() || null,
        String(b.bank_name ?? "").trim() || null,
        accountNumber || null,
        businessMode,
        id,
        user.id,
      ]
    );

    if (!rows[0]) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    return NextResponse.json(rows[0]);
    } catch (err) {
    console.error("PUT /api/stores/[id] failed:", err);
    return NextResponse.json(
      { error: "Could not update the store." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not logged in." }, { status: 401 });
    }

    // only the owner can delete their business space
    const owned = await pool.query(
      "SELECT 1 FROM stores WHERE id = $1 AND owner_id = $2",
      [id, user.id]
    );

    if (!owned.rows[0]) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    // remove the business's products first (skipped if there are none)
    try {
      await pool.query("DELETE FROM products WHERE store_id = $1", [id]);
    } catch {}

    const { rowCount } = await pool.query(
      "DELETE FROM stores WHERE id = $1 AND owner_id = $2",
      [id, user.id]
    );

    if (!rowCount) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete the business space." },
      { status: 500 }
    );
  }
}