// Save as: app/api/bookings/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { createPayout } from "@/lib/paystack";
import { onlineFees } from "@/lib/fee";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// booked times for one service, so the page can grey them out
export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const serviceId = Number(new URL(req.url).searchParams.get("serviceId"));
  if (!serviceId) return NextResponse.json([]);

  const { rows } = await pool.query(
    `SELECT booking_date::text AS date, start_min AS start, end_min AS "end",
       CASE WHEN customer_id = $2 THEN service_name END AS mine
     FROM bookings WHERE service_id = $1 AND booking_date >= CURRENT_DATE
     AND (status = 'confirmed' OR (status = 'pending'
       AND customer_id IS DISTINCT FROM $2 AND created_at > now() - interval '30 minutes'))`,
    [serviceId, user?.id ?? null]
  );
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Please log in to book.", 401);

  try {
    const b = await req.json();
    const s = (await pool.query("SELECT * FROM services WHERE id = $1", [b.serviceId])).rows[0];
    if (!s || s.status === "draft") return fail("Service not found.", 404);

    const wanted: any[] = Array.isArray(b.items) ? b.items.slice(0, 10) : [];
    if (!wanted.length) return fail("Add at least one appointment.");

    // prices and times are checked against the database (Nigeria time)
    const variants: any[] = s.variants ?? [];
    const open: string[] = (s.days ?? []).map((d: string) => d.trim().slice(0, 3).toLowerCase());
    const lines: any[] = [];
    for (const item of wanted) {
      const variant = variants.find((v) => String(v.id) === String(item.variantId));
      if (variants.length && !variant) return fail("Select a sub service.");
      const unit = (variants.length ? variant.unit : s.unit) ?? "";
      const quantity = unit ? Number(item.quantity) : 1;
      const whole = ["hour", "day", "item", "person", "trip"].includes(unit);
      if (!(quantity > 0 && quantity < 100000) || (whole && !Number.isInteger(quantity))) {
        return fail("Enter a valid quantity.");
      }
      const amount = Math.round(Number(variant?.price ?? s.price ?? 0) * quantity);
      if (!(amount > 0)) return fail("This service has no price yet.");

      const date = String(item.date);
      const slot = String(item.slot);
      const start = toMinutes(slot);
      const end = start + (unit === "hour" ? quantity * 60 : 60);
      const when = new Date(`${date}T00:00:00+01:00`).getTime() + start * 60000;
      const day = DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
      if (!(when > Date.now()) || (open.length && !open.includes(day))) return fail("Pick another date or time.");
      if (!s.time_from || start < toMinutes(s.time_from) || end > toMinutes(s.time_to)) {
        return fail("That time is outside working hours.");
      }
      // different sub services can share a time; the same one can't
      const lineName = variant ? `${s.name} (${variant.name})` : s.name;
      if (lines.some((l) => l.name === lineName && l.date === date && start < l.end && end > l.start)) {
        return fail("Two of your appointments overlap.");
      }
      const taken = await pool.query(
        `SELECT 1 FROM bookings WHERE service_id = $1 AND booking_date = $2
         AND start_min < $4 AND end_min > $3
         AND ((status = 'confirmed' AND (customer_id <> $5 OR service_name = $6))
           OR (status = 'pending' AND customer_id <> $5 AND created_at > now() - interval '30 minutes'))`,
        [s.id, date, start, end, user.id, lineName]
      );
      if (taken.rowCount) return fail(`${date} ${slot} is already booked.`);
      lines.push({ name: lineName, date, slot, start, end, quantity, amount, fare: 0 });
    }

    // transport is charged once for each day you visit
    if (b.home) {
      const fare = Number(s.transport?.[b.zone]);
      if (!(fare >= 0) || !String(b.address).trim()) return fail("Add your area and address.");
      const seen = new Set<string>();
      for (const l of lines) {
        if (!seen.has(l.date)) l.fare = fare;
        seen.add(l.date);
      }
    }

    const name = String(b.name ?? "").trim();
    const phone = String(b.phone ?? "").trim();
    const email = String(b.email ?? "").trim();
    const details = String(b.details ?? "").trim();
    if (!name || !phone || !email || !details) return fail("Fill in all required fields.");

    const store = (await pool.query("SELECT * FROM stores WHERE id = $1", [s.store_id])).rows[0];
    let subaccount: string | undefined = store.paystack_subaccount;
    if (!subaccount && store.bank_name && store.account_number) {
      subaccount = (await createPayout(store.name, store.bank_name, store.account_number)).code;
      if (subaccount) {
        await pool.query("UPDATE stores SET paystack_subaccount = $1 WHERE id = $2", [subaccount, store.id]);
      }
    }
    if (!subaccount) return fail("This provider can’t take online payment yet.");

    const amount = lines.reduce((n, l) => n + l.amount, 0);
    const fare = lines.reduce((n, l) => n + l.fare, 0);
    const fees = onlineFees(amount, fare);
    const reference = `BK-${crypto.randomUUID()}`;

    // one row per appointment; the service fee sits on the first row
    for (const [i, l] of lines.entries()) {
      const extra = i === 0 ? fees.charge - amount - fare : 0;
      await pool.query(
        `INSERT INTO bookings (store_id, service_id, service_name, customer_id, customer_name, phone,
           customer_email, booking_date, slot, start_min, end_min, address, details, quantity,
           amount, fare, commission, total, payment_ref)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [s.store_id, s.id, l.name, user.id, name, phone, email, l.date, l.slot, l.start, l.end,
          b.home ? String(b.address).trim() : null, details, l.quantity, l.amount, l.fare,
          i === 0 ? fees.commission : 0, l.amount + l.fare + extra, reference]
      );
    }

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: fees.charge * 100,
        reference,
        subaccount,
        bearer: "subaccount",
        transaction_charge: fees.commission * 100,
        callback_url: `${new URL(req.url).origin}/api/bookings/verify`,
      }),
    });
    const paystack = await res.json();
    if (!paystack.status) {
      console.error("PAYSTACK INIT ERROR:", paystack.message);
      return fail("Could not start payment.", 502);
    }
    return NextResponse.json({ url: paystack.data.authorization_url });
  } catch (error) {
    console.error("BOOKING ERROR:", error);
    return fail("Could not book. Try again.", 500);
  }
}