// Save as: app/api/seller/bookings/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ownsStore } from "@/lib/owner";

export async function GET(req: Request) {
  const storeId = new URL(req.url).searchParams.get("storeId");
  if (!(await ownsStore(storeId))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  try {
    const [bookings, orders] = await Promise.all([
      pool.query(
        `SELECT *, booking_date::text AS day FROM bookings
         WHERE store_id = $1 ORDER BY created_at DESC LIMIT 200`,
        [storeId]
      ),
      pool.query(
        `SELECT o.*, p.name AS product,
           (SELECT string_agg((i->>'qty') || 'x ' || (i->>'name'), ', ')
            FROM jsonb_array_elements(o.items) i) AS item_list
         FROM orders o LEFT JOIN products p ON p.id = o.product_id
         WHERE o.store_id = $1 ORDER BY o.created_at DESC LIMIT 200`,
        [storeId]
      ),
    ]);

    const rows = [
      ...bookings.rows.map((b, i) => ({
        key: `b${i}`,
        type: "booking",
        title: b.service_name,
        customer: b.customer_name,
        phone: b.phone,
        email: b.customer_email,
        when: `${b.day}, ${b.slot}`,
        place: b.address ?? "At your location",
        notes: b.details,
        quantity: Number(b.quantity),
        fare: Number(b.fare ?? 0),
        total: Number(b.total),
        paid: b.payment_status === "paid",
        method: "Online",
        status: b.status,
        ref: b.payment_ref,
        created: b.created_at,
      })),
      ...orders.rows.map((o) => ({
        key: `o${o.id}`,
        type: "order",
        title: o.product ?? "Product",
        customer: o.customer_name,
        phone: o.phone,
        email: o.customer_email,
        when: o.delivery_method ?? "",
        place: o.address ?? "Store pickup",
        notes: o.item_list,
        quantity: Number(o.quantity),
        fare: Number(o.delivery_fee ?? 0),
        total: Number(o.total),
        paid: o.payment_status === "paid",
        method: o.payment_method === "online" ? "Online" : "On delivery",
        status: o.status,
        ref: o.payment_ref,
        created: o.created_at,
      })),
    ].sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime());

    return NextResponse.json(rows);
  } catch (error) {
    console.error("SELLER BOOKINGS ERROR:", error);
    return NextResponse.json({ error: "Could not load." }, { status: 500 });
  }
}