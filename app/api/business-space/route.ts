import { NextResponse } from "next/server";
import { pool } from "../../../lib/db";
import { createClient } from "../../../lib/supabase/server";

async function getUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

function clean(body: any) {
  return {
    businessName: String(body.businessName ?? "").trim(),
    businessProfile: body.businessProfile ?? null,
    description: body.description ?? null,
    logoUrl: body.logoUrl ?? null,
    country: body.country ?? null,
    city: body.city ?? null,
    category: String(body.category ?? "").trim(),
    phone: String(body.phone ?? "").trim(),
    email: body.email ?? null,
    bankName: body.bankName ?? null,
    accountNumber: body.accountNumber ?? null,
  };
}

// GET -> my business space (or null)
export async function GET() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const { rows } = await pool.query(
    "SELECT * FROM business_spaces WHERE owner_id = $1",
    [userId]
  );
  return NextResponse.json(rows[0] ?? null);
}

// PUT -> SAVE business info (first save or edit). Never creates the space.
export async function PUT(req: Request) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const d = clean(body);
  if (!d.businessName || !d.category || !d.phone) {
    return NextResponse.json(
      { error: "Business name, category and phone are required." },
      { status: 400 }
    );
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO business_spaces
        (owner_id, business_name, business_profile, description, logo_url,
         country, city, category, phone, email, bank_name, account_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (owner_id) DO UPDATE SET
         business_name = EXCLUDED.business_name,
         business_profile = EXCLUDED.business_profile,
         description = EXCLUDED.description,
         logo_url = EXCLUDED.logo_url,
         country = EXCLUDED.country,
         city = EXCLUDED.city,
         category = EXCLUDED.category,
         phone = EXCLUDED.phone,
         email = EXCLUDED.email,
         bank_name = EXCLUDED.bank_name,
         account_number = EXCLUDED.account_number,
         updated_at = now()
       RETURNING *`,
      [
        userId,
        d.businessName,
        d.businessProfile,
        d.description,
        d.logoUrl,
        d.country,
        d.city,
        d.category,
        d.phone,
        d.email,
        d.bankName,
        d.accountNumber,
      ]
    );
    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not save business information." },
      { status: 500 }
    );
  }
}

// POST -> CREATE the business space (only after info is saved, only once)
export async function POST() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE business_spaces
       SET is_created = true, updated_at = now()
       WHERE owner_id = $1 AND is_created = false
       RETURNING *`,
      [userId]
    );

    if (rows[0]) {
      return NextResponse.json(rows[0], { status: 201 });
    }

    const existing = await pool.query(
      "SELECT is_created FROM business_spaces WHERE owner_id = $1",
      [userId]
    );

    if (existing.rows[0]?.is_created) {
      return NextResponse.json(
        { error: "You already have a business space." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Save your business information first." },
      { status: 400 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not create business space." },
      { status: 500 }
    );
  }
}

// DELETE -> delete my business space (the only way to create a new one)
export async function DELETE() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  try {
    await pool.query("DELETE FROM business_spaces WHERE owner_id = $1", [
      userId,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not delete business space." },
      { status: 500 }
    );
  }
}