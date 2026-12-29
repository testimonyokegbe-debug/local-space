// Save as: app/api/bookings/verify/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { confirmBooking } from "@/lib/bookings";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") ?? "";
  const { rows } = await pool.query(
    "SELECT store_id, service_id FROM bookings WHERE payment_ref = $1",
    [reference]
  );
  if (!rows[0]) return NextResponse.redirect(new URL("/", url));

  let result = "failed";
  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }, cache: "no-store" }
    );
    const { data } = await res.json();
    if (data?.status === "success") {
      const booking = await confirmBooking(reference, data.amount, data.currency);
      if (booking) result = booking.status === "needs_refund" ? "taken" : "paid";
    }
  } catch (error) {
    console.error("BOOKING VERIFY ERROR:", error);
  }

  const { store_id, service_id } = rows[0];
  return NextResponse.redirect(
    new URL(`/Service/${store_id}/service/${service_id}?booking=${result}`, url)
  );
}