// Save as: lib/booking.ts
import nodemailer from "nodemailer";
import { pool } from "@/lib/db";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const naira = (n: unknown) => `₦${Number(n).toLocaleString("en-NG")}`;

// marks every appointment in one payment as paid, then emails once
export async function confirmBooking(reference: string, amount: number, currency: string) {
  const client = await pool.connect();
  let rows: any[] = [];
  let changed = 0;
  try {
    await client.query("BEGIN");
    rows = (
      await client.query(
        "SELECT *, booking_date::text AS day FROM bookings WHERE payment_ref = $1 ORDER BY booking_date, start_min",
        [reference]
      )
    ).rows;
    const total = rows.reduce((sum, r) => sum + Number(r.total), 0);
    if (!rows.length || currency !== "NGN" || amount !== Math.round(total * 100)) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query("SELECT pg_advisory_xact_lock($1)", [rows[0].service_id]);
    for (const r of rows) {
      const clash = await client.query(
        `SELECT 1 FROM bookings WHERE service_id = $1 AND booking_date = $2 AND payment_ref <> $3
         AND status = 'confirmed' AND start_min < $5 AND end_min > $4
         AND (customer_id <> $6 OR service_name = $7)`,
        [r.service_id, r.day, reference, r.start_min, r.end_min, r.customer_id, r.service_name]
      );
      const updated = await client.query(
        "UPDATE bookings SET payment_status = 'paid', status = $2 WHERE id = $1 AND payment_status <> 'paid'",
        [r.id, clash.rowCount ? "needs_refund" : "confirmed"]
      );
      changed += updated.rowCount ?? 0;
      if (updated.rowCount) r.status = clash.rowCount ? "needs_refund" : "confirmed";
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  if (changed) await sendEmails(rows);
  return { status: rows.some((r) => r.status === "needs_refund") ? "needs_refund" : "confirmed" };
}

async function sendEmails(rows: any[]) {
  const b = rows[0];
  const sum = (key: string) => rows.reduce((n, r) => n + Number(r[key]), 0);
  try {
        const found = await pool.query("SELECT name, email, phone FROM stores WHERE id = $1", [b.store_id]);
    const store = found.rows[0];
    const details = [
      `Ref: ${b.payment_ref}`,
      ...rows.map(
        (r, i) =>
          `${i + 1}. ${r.service_name}, ${r.day}, ${r.slot}, qty ${Number(r.quantity)}${r.status === "needs_refund" ? " (TIME TAKEN)" : ""}`
      ),
      `Location: ${b.address ?? "At provider location"}`,
      `Notes: ${b.details}`,
    ];
    const warning = rows.some((r) => r.status === "needs_refund")
      ? "\nYou are already booked for a time above. Please reschedule or refund the customer."
      : "";

    await Promise.all([
      transporter.sendMail({
        from: { name: `${store.name} via Local Space`, address: process.env.SMTP_USER! },
        to: b.customer_email,
        replyTo: store.email || undefined,
        subject: `Receipt: ${b.service_name}`,
        text: [
          `Hello ${b.customer_name}, here is your receipt.`, "",
          ...details, "",
          `Services: ${naira(sum("amount"))}`,
          `Transport: ${naira(sum("fare"))}`,
          `Service fee: ${naira(sum("total") - sum("amount") - sum("fare"))}`,
          `TOTAL PAID: ${naira(sum("total"))}`, "",
          `Provider phone: ${store.phone ?? "Not provided"}`, "",
          "If the provider is already booked for that time, your booking will be rescheduled or refunded contact the service provider. Thank you.",
        ].join("\n"),
      }),
      store.email &&
        transporter.sendMail({
          from: `"Local Space" <${process.env.SMTP_USER}>`,
          to: store.email,
          replyTo: b.customer_email,
          subject: `New booking: ${rows.length} appointment(s), ${b.day}`,
          text: [
            `Hello ${store.name}, you have a paid booking.`, "",
            ...details,
            `Customer: ${b.customer_name}, ${b.phone}`, warning,
          ].join("\n"),
        }),
    ]);
  } catch (error) {
    console.error("BOOKING EMAIL ERROR:", error);
  }
}