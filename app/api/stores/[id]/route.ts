// Replace: app/api/stores/[id]/route.ts
import { NextResponse } from "next/server";
import { pool } from "../../../../lib/db";
import { createClient } from "../../../../lib/supabase/server";
import { createPayout, publicStore } from "../../../../lib/paystack";

type Ctx = { params: Promise<{ id: string }> };

const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const { rows } = await pool.query("SELECT * FROM stores WHERE id = $1", [id]);
    if (!rows[0]) return fail("Store not found.", 404);
    return NextResponse.json(publicStore(rows[0]));
  } catch {
    return fail("Could not load the store.", 500);
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const user = await getUser();
    if (!user) return fail("Not logged in.", 401);

    const current = (
      await pool.query("SELECT * FROM stores WHERE id = $1 AND owner_id = $2", [id, user.id])
    ).rows[0];
    if (!current) return fail("Store not found.", 404);

    const b = await req.json();
    const name = String(b.name ?? "").trim();
    if (!name) return fail("Business name is required.");

    const taken = await pool.query(
      `SELECT 1 FROM stores
       WHERE lower(trim(name)) = lower($1) AND owner_id IS DISTINCT FROM $2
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

    // only ask Paystack again if the bank details changed
    let code: string | null = current.paystack_subaccount;
    let accountName: string | undefined;
    const changed =
      bankName !== (current.bank_name ?? "") ||
      accountNumber !== (current.account_number ?? "");

    if (!bankName) code = null;
    else if (changed || !code) {
      const payout = await createPayout(name, bankName, accountNumber);
      if (payout.error) return fail(payout.error);
      code = payout.code ?? null;
      accountName = payout.accountName;
    }

    const businessMode = b.business_mode === "duo" ? "duo" : "single";

    const { rows } = await pool.query(
      `UPDATE stores SET
        name = $1, description = $2, category = $3, phone = $4, email = $5,
        address = $6, location = $7, logo_url = $8,
        seller_type = $9, country = $10, bank_name = $11, account_number = $12,
        business_mode = $13, paystack_subaccount = $14
       WHERE id = $15 AND owner_id = $16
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
        businessMode,
        code,
        id,
        user.id,
      ]
    );

    return NextResponse.json({ ...rows[0], accountName });
  } catch (err) {
    console.error("PUT /api/stores/[id] failed:", err);
    return fail("Could not update the store.", 500);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const user = await getUser();
    if (!user) return fail("Not logged in.", 401);

    // only the owner can delete their business space
    const owned = await pool.query(
      "SELECT 1 FROM stores WHERE id = $1 AND owner_id = $2",
      [id, user.id]
    );
    if (!owned.rows[0]) return fail("Store not found.", 404);

    // remove the business's products first (skipped if there are none)
    try {
      await pool.query("DELETE FROM products WHERE store_id = $1", [id]);
    } catch {}

    const { rowCount } = await pool.query(
      "DELETE FROM stores WHERE id = $1 AND owner_id = $2",
      [id, user.id]
    );
    if (!rowCount) return fail("Store not found.", 404);

    return NextResponse.json({ ok: true });
  } catch {
    return fail("Could not delete the business space.", 500);
  }
}