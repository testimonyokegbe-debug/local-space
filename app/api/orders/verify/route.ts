// Save as: app/api/orders/verify/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { takeStock } from "@/lib/stock";
import { sendOrderEmail } from "@/lib/email";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") ?? "";

  const { rows } = await pool.query(
    `SELECT o.*, p.store_id AS shop FROM orders o
     JOIN products p ON p.id = o.product_id
     WHERE o.payment_ref = $1`,
    [reference]
  );
  const order = rows[0];
  if (!order) return NextResponse.redirect(new URL("/", url));

  const back = (result: string) =>
    NextResponse.redirect(
      new URL(`/store/${order.shop}/product/${order.product_id}?order=${result}`, url)
    );

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
      cache: "no-store",
    }
  );
  const { data } = await res.json();

  const paid =
    data?.status === "success" &&
    data.currency === "NGN" &&
    data.amount === Math.round(Number(order.total) * 100);
  if (!paid) return back("failed");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // only the first visit marks it paid, so stock drops once
    const updated = await client.query(
      "UPDATE orders SET payment_status = 'paid' WHERE id = $1 AND payment_status <> 'paid'",
      [order.id]
    );

    if (updated.rowCount) {
      if (!(await takeStock(client, order))) {
        // paid, but sold out in the meantime
        await client.query("UPDATE orders SET status = 'needs_refund' WHERE id = $1", [order.id]);
      }
    }
    await client.query("COMMIT");
    if (updated.rowCount) await sendOrderEmail(reference);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("VERIFY ERROR:", error);
    return back("error");
  } finally {
    client.release();
  }

  return back("paid");
}