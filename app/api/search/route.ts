import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const type = params.get("type") === "service" ? "service" : "store";
    const q = (params.get("q") ?? "").trim();

    if (!q) return NextResponse.json({ businesses: [], items: [] });

    const term = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const table = type === "service" ? "services" : "products";

    const businesses = await pool.query(
      `SELECT id, name, category FROM stores
       WHERE is_created = true AND seller_type = $1
         AND (name ILIKE $2 OR category ILIKE $2)
       ORDER BY created_at DESC LIMIT 4`,
      [type, term]
    );

    // duo businesses are searchable from both the store and service pages
    const items = await pool.query(
      `SELECT i.id, i.name, s.name AS business_name
       FROM ${table} i
       JOIN stores s ON s.id = i.store_id
       WHERE s.is_created = true
         AND (s.seller_type = $1 OR s.business_mode = 'duo')
         AND i.name ILIKE $2
       ORDER BY i.id DESC LIMIT 6`,
      [type, term]
    );

    return NextResponse.json({
      businesses: businesses.rows,
      items: items.rows,
    });
  } catch {
    return NextResponse.json({ businesses: [], items: [] });
  }
}