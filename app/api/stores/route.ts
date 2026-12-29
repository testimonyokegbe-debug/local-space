// Replace: app/api/stores/route.ts
import { NextResponse } from "next/server";
import { pool } from "../../../lib/db";
import { createClient } from "../../../lib/supabase/server";
import { createPayout, publicStore } from "../../../lib/paystack";

const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

// GET /api/stores, ?type=store, ?type=service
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

    return NextResponse.json(rows.map(publicStore));
  } catch {
    return fail("Could not load stores.", 500);
  }
}

// POST = SAVE a draft (is_created stays false until the user clicks Create)
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Not logged in.", 401);

    const b = await req.json();
    const name = String(b.name ?? "").trim();
    if (!name) return fail("Business name is required.");

    // business names must be unique
    const taken = await pool.query(
      `SELECT 1 FROM stores
       WHERE lower(trim(name)) = lower($1) AND owner_id <> $2
       LIMIT 1`,
      [name, user.id]
    );
    if (taken.rows.length > 0) {
      return fail("That business name is already taken. Try another one.", 409);
    }

    const sellerType = b.seller_type ?? null;
    if (sellerType !== null && !["store", "service"].includes(sellerType)) {
      return fail("Invalid seller type.");
    }

    const bankName = String(b.bank_name ?? "").trim();
    const accountNumber = String(b.account_number ?? "").trim();
    if (accountNumber && !/^\d{10}$/.test(accountNumber)) {
      return fail("Account number must be 10 digits.");
    }
    if (Boolean(bankName) !== Boolean(accountNumber)) {
      return fail("Enter both your bank and account number.");
    }

    const payout = bankName ? await createPayout(name, bankName, accountNumber) : {};
    if (payout.error) return fail(payout.error);

    const businessMode = b.business_mode === "duo" ? "duo" : "single";

    const { rows } = await pool.query(
      `INSERT INTO stores
        (name, description, category, phone, email, address, location, logo_url,
         seller_type, country, bank_name, account_number, owner_id, business_mode,
         paystack_subaccount, is_created)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, false)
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
        bankName || null,
        accountNumber || null,
        user.id,
        businessMode,
        payout.code ?? null,
      ]
    );

    return NextResponse.json(
      { ...rows[0], accountName: payout.accountName },
      { status: 201 }
    );
  } catch (err: any) {
    // the database blocks a second business of the same type
    if (err?.code === "23505") {
      return fail("You already have a business of this type.", 409);
    }
    console.error("POST /api/stores failed:", err);
    return fail("Could not save your business information.", 500);
  }
}