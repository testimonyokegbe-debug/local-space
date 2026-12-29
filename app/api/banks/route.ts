// Save as: app/api/banks/route.ts
import { NextResponse } from "next/server";

export async function GET() {
  const res = await fetch("https://api.paystack.co/bank?country=nigeria&currency=NGN", {
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    cache: "no-store",
  });
  const { data } = await res.json();
  return NextResponse.json({ banks: data ?? [] });
}