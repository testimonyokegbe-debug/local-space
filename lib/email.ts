// Save as: lib/email.ts
import nodemailer from "nodemailer";
import { pool } from "@/lib/db";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// emails the seller and the buyer; a failed email never breaks the order
export async function sendOrderEmail(reference: string) {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, s.email, s.phone AS store_phone, s.name AS store, p.name AS product, COALESCE((SELECT string_agg((i->>'qty') || 'x ' || (i->>'name'), ', ')
         FROM jsonb_array_elements(o.items) i), v.name) AS variant
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN products p ON p.id = o.product_id
       LEFT JOIN product_variants v ON v.id::text = o.variant_id
       WHERE o.payment_ref = $1`,
      [reference]
    );
    const o = rows[0];
    if (!o) return;

    const payment =
      o.payment_method === "online"
        ? "PAID ONLINE"
        : `PAY ON DELIVERY: collect ₦${Number(o.total).toLocaleString("en-NG")}`;

    const item = `${o.quantity}x ${o.product}${o.variant ? ` (${o.variant})` : ""}`;
    const total = `₦${Number(o.total).toLocaleString("en-NG")}`;

    // the buyer's copy: replying goes straight to the seller
    const toBuyer = o.customer_email
      ? transporter.sendMail({
          from: { name: `${o.store} via Local Space`, address: process.env.SMTP_USER! },
          to: o.customer_email,
          replyTo: o.email || undefined,
          subject: `Your order from ${o.store}`,
          text: [
            `Hello ${o.customer_name}, we received your order.`,
            "",
            `Item: ${item}`,
            o.payment_method === "online" ? `Paid online: ${total}` : `Pay on delivery: ${total}`,
            `Delivery to: ${o.address ?? "Store pickup"}`,
            `Seller phone: ${o.store_phone ?? "Not provided"}`,
            o.status === "needs_refund" ? "\nSorry, this item just sold out. The seller will contact you about a refund." : "",
          ].join("\n"),
        })
      : undefined;

    const toSeller = o.email && transporter.sendMail({
      from: `"Local Space" <${process.env.SMTP_USER}>`,
      to: o.email,
      replyTo: o.customer_email || undefined,
      subject: `New order: ${o.quantity}x ${o.product}`,
      text: [
        `Hello ${o.store}, you have a new order.`,
        "",
        `Item: ${o.quantity}x ${o.product}${o.variant ? ` (${o.variant})` : ""}`,
        `Payment: ${payment}`,
        `Buyer: ${o.customer_name}`,
        `Phone: ${o.phone}`,
        `Address: ${o.address ?? "Store pickup"}`,
        o.status === "needs_refund" ? "\nThis item sold out. Please refund the buyer." : "",
      ].join("\n"),
    });

    await Promise.all([toBuyer, toSeller]);
  } catch (error) {
    console.error("ORDER EMAIL ERROR:", error);
  }
}