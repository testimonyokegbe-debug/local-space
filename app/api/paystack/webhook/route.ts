// Save as: app/api/paystack/webhook/route.ts
import { createHmac, timingSafeEqual } from "crypto";
import { pool } from "@/lib/db";
import { confirmBooking } from "@/lib/bookings";
import { takeStock } from "@/lib/stock";
import { sendOrderEmail } from "@/lib/email";

export async function POST(req: Request) {
  const body = await req.text();

  // make sure the message really came from Paystack
  const expected = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!)
    .update(body)
    .digest("hex");
  const received = req.headers.get("x-paystack-signature") ?? "";
  if (
    received.length !== expected.length ||
    !timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  ) {
    return new Response("Invalid signature", { status: 401 });
  }

  const { event, data } = JSON.parse(body);
  if (event !== "charge.success") return new Response("Ignored");

  // booking payments
  if (String(data.reference).startsWith("BK-")) {
    await confirmBooking(data.reference, data.amount, data.currency);
    return new Response("OK");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // only an unpaid order changes, so stock never drops twice
    const { rows } = await client.query(
      `UPDATE orders SET payment_status = 'paid'
       WHERE payment_ref = $1 AND payment_status <> 'paid'
         AND round(total * 100) = $2 AND $3 = 'NGN'
       RETURNING *`,
      [data.reference, data.amount, data.currency]
    );
    const order = rows[0];

    if (order) {
      if (!(await takeStock(client, order))) {
        // paid, but sold out in the meantime
        await client.query("UPDATE orders SET status = 'needs_refund' WHERE id = $1", [order.id]);
      }
    }

    await client.query("COMMIT");
    if (order) await sendOrderEmail(order.payment_ref);
    return new Response("OK");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("WEBHOOK ERROR:", error);
    return new Response("Error", { status: 500 }); // Paystack will try again
  } finally {
    client.release();
  }
}