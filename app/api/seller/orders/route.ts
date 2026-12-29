// Save as: app/api/seller/orders/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  // unpaid online orders are hidden
  const { rows } = await pool.query(
    `SELECT o.*, p.name AS product, COALESCE((SELECT string_agg((i->>'qty') || 'x ' || (i->>'name'), ', ')
         FROM jsonb_array_elements(o.items) i), v.name) AS variant
     FROM orders o
     JOIN stores s ON s.id = o.store_id
     JOIN products p ON p.id = o.product_id
     LEFT JOIN product_variants v ON v.id::text = o.variant_id
     WHERE s.owner_id = $1
       AND (o.payment_method = 'pod' OR o.payment_status = 'paid')
     ORDER BY o.created_at DESC`,
    [user.id]
  );

  return NextResponse.json({ orders: rows });
}

// mark an order as delivered
export async function PATCH(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const { id } = await req.json();
  const { rowCount } = await pool.query(
    `UPDATE orders o SET status = 'delivered'
     FROM stores s
     WHERE o.id = $1 AND s.id = o.store_id AND s.owner_id = $2
       AND o.status = 'pending'`,
    [id, user.id]
  );

  if (!rowCount) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}