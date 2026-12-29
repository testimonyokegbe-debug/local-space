// Save as: app/api/seller/dashboard/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ownsStore } from "@/lib/owner";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const storeId = params.get("storeId");
  if (!(await ownsStore(storeId))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  const days = [30, 90, 180, 365].includes(Number(params.get("days"))) ? Number(params.get("days")) : 30;
  const unit = days === 30 ? "day" : days === 90 ? "week" : "month";

  try {
    const { rows } = await pool.query(
      `WITH sales AS (
         SELECT created_at, total, commission, status, payment_status,
           payment_ref AS ref, 1 AS qty
         FROM bookings WHERE store_id = $1
         UNION ALL
         SELECT created_at, total, commission, status, payment_status,
           COALESCE(payment_ref, id::text), quantity
         FROM orders WHERE store_id = $1
       )
       SELECT to_char(date_trunc($3::text, created_at), 'YYYY-MM-DD') AS date,
         COALESCE(SUM(total) FILTER (WHERE status IS DISTINCT FROM 'needs_refund'), 0)::float AS sales,
         COALESCE(SUM(total - COALESCE(commission, 0)) FILTER (WHERE status IS DISTINCT FROM 'needs_refund'), 0)::float AS profit,
         COALESCE(SUM(total) FILTER (WHERE status = 'needs_refund'), 0)::float AS loss,
         COALESCE(SUM(qty) FILTER (WHERE status IS DISTINCT FROM 'needs_refund'), 0)::int AS sold,
         COUNT(DISTINCT ref)::int AS payments
       FROM sales
       WHERE payment_status = 'paid' AND created_at > now() - make_interval(days => $2::int)
       GROUP BY 1 ORDER BY 1`,
      [storeId, days, unit]
    );
    return NextResponse.json(rows);
  } catch (error) {
    console.error("DASHBOARD ERROR:", error);
    return NextResponse.json({ error: "Could not load." }, { status: 500 });
  }
}