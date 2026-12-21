import { NextResponse } from "next/server";
import { pool } from "../../../lib/db";
import { createClient } from "../../../lib/supabase/server";

// GET /api/stores              -> every created business
// GET /api/stores?type=store   -> only businesses registered as a store
// GET /api/stores?type=service -> only businesses registered as a service
export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const type = params.get("type");
    const q = (params.get("q") ?? "").trim();
    const term = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

    const validType = type === "store" || type === "service";
    const childTable = type === "service" ? "services" : "products";

    const { rows } = await pool.query(
      `SELECT * FROM stores s
       WHERE s.is_created = true
         AND ($1::text IS NULL OR s.seller_type = $1)
         AND (
           $2 = ''
           OR s.name ILIKE $3
           OR s.category ILIKE $3
           OR EXISTS (
             SELECT 1 FROM ${childTable} c
             WHERE c.store_id = s.id AND c.name ILIKE $3
           )
         )
       ORDER BY s.id DESC`,
      [validType ? type : null, q, term]
    );

    return NextResponse.json(rows);
  } catch {
    return NextResponse.json(
      { error: "Could not load stores." },
      { status: 500 }
    );
  }
}

// POST = SAVE a draft (is_created stays false until the user clicks Create)
export async function POST(req: Request) {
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
       WHERE lower(trim(name)) = lower($1) AND owner_id <> $2
       LIMIT 1`,
      [name, user.id]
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
      `INSERT INTO stores
        (name, description, category, phone, email, address, location, logo_url,
         seller_type, country, bank_name, account_number, owner_id, business_mode,
         is_created)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, false)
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
        user.id,
        businessMode,
      ]
    );

    return NextResponse.json(rows[0], { status: 201 });
  } catch (err: any) {
    // the database blocks a second business of the same type
    if (err?.code === "23505") {
      return NextResponse.json(
        { error: "You already have a business of this type." },
        { status: 409 }
      );
    }

    console.error("POST /api/stores failed:", err);
    return NextResponse.json(
      { error: "Could not save your business information." },
      { status: 500 }
    );
  }
}