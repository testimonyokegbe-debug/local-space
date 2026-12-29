// Save as: app/api/orders/route.ts
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { takeStock } from "@/lib/stock";
import { sendOrderEmail } from "@/lib/email";
import { createClient } from "@/lib/supabase/server";
import { onlineFees } from "@/lib/fee";

const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

// uses the bank details from the business form; creates the subaccount once
async function getSubaccount(storeId: number): Promise<string | undefined> {
  const { rows } = await pool.query(
    "SELECT name, bank_name, account_number, paystack_subaccount FROM stores WHERE id = $1",
    [storeId]
  );
  const store = rows[0];
  if (store?.paystack_subaccount) return store.paystack_subaccount;
  if (!store?.bank_name || !store.account_number) return;

  const headers = {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
    "Content-Type": "application/json",
  };
  const banks = await (
    await fetch("https://api.paystack.co/bank?country=nigeria&currency=NGN", { headers })
  ).json();
  const bank = banks.data?.find((b: { name: string }) => b.name === store.bank_name);
  if (!bank) return;

  const res = await fetch("https://api.paystack.co/subaccount", {
    method: "POST",
    headers,
    body: JSON.stringify({
      business_name: store.name,
      settlement_bank: bank.code,
      account_number: store.account_number,
      percentage_charge: 0, // localspace commission
    }),
  });
  const result = await res.json();
  if (!result.status) {
    console.error("SUBACCOUNT ERROR:", result.message);
    return;
  }

  const code: string = result.data.subaccount_code;
  await pool.query("UPDATE stores SET paystack_subaccount = $1 WHERE id = $2", [code, storeId]);
  return code;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return fail("Please log in to place an order.", 401);

  const client = await pool.connect();
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const address = String(body.address ?? "").trim();
    const method = body.paymentMethod === "online" ? "online" : "pod";

    if (!name || !phone) return fail("Enter your name and phone number.");

    // prices and fees come from the database, never from the browser
    const { rows } = await client.query(
      "SELECT id, store_id, price, quantity, delivery FROM products WHERE id = $1",
      [body.productId]
    );
    const product = rows[0];
    if (!product) return fail("Product not found.", 404);

    const { rows: variants } = await client.query(
      "SELECT id::text AS id, name, price, quantity FROM product_variants WHERE product_id = $1",
      [product.id]
    );
    // one line per sub product, or one line for a product without any
    const wanted: { variantId?: string; qty: number }[] =
      variants.length > 0 ? (body.items ?? []) : [{ qty: Number(body.qty) }];
    const lines = [];
    const seen = new Set<string>();
    for (const w of wanted) {
      const variant = variants.find((v) => v.id === String(w.variantId));
      const id: string | null = variant?.id ?? null;
      const qty = Number(w.qty);
      if (variants.length > 0 && (!variant || seen.has(variant.id))) return fail("Choose a sub product.");
      if (!Number.isInteger(qty) || qty < 1) return fail("Invalid quantity.");
      if (qty > (variant ?? product).quantity) return fail("Not enough in stock.");
      if (id) seen.add(id);
      lines.push({ id, qty, name: variant?.name, price: Number(variant?.price ?? product.price) });
    }
    if (!lines.length) return fail("Choose at least one item.");
    const quantity = lines.reduce((sum, l) => sum + l.qty, 0);
    const savedItems = variants.length > 0 ? lines : null;

    const key = String(body.deliveryKey ?? "");
    const value = product.delivery?.[key];
    const pickup = /pickup/i.test(key) && String(value) === "true";
    const fee = pickup ? 0 : Number(value);
    if (!pickup && !(fee > 0)) return fail("Choose a delivery method.");
    if (!pickup && !address) return fail("Enter your delivery address.");

    const items = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
    const fees = onlineFees(items, fee);
    // pay on delivery: no Paystack fee, but our commission still applies
    const total = method === "online" ? fees.charge : items + fee + fees.commission;
    const reference = `LS-${crypto.randomUUID()}`;

    // online money must go to the seller's account
    let subaccount: string | undefined;
    if (method === "online") {
      subaccount = await getSubaccount(product.store_id);
      if (!subaccount) {
        return fail("This seller can’t take online payment yet. Choose Pay on Delivery.");
      }
    }

    await client.query("BEGIN");
    await client.query(
      `INSERT INTO orders (store_id, product_id, variant_id, customer_id,
         customer_name, phone, address, quantity, delivery_method,
         delivery_fee, total, payment_method, payment_ref, commission, customer_email, items)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [product.store_id, product.id, null, user.id, name, phone,
        pickup ? null : address, quantity, key, fee, total, method, reference, fees.commission, user.email,
        savedItems && JSON.stringify(savedItems)]
    );

    // pay on delivery: take the stock now
    if (method === "pod") {
      const inStock = await takeStock(client, {
        items: savedItems,
        quantity,
        product_id: product.id,
      });
      if (!inStock) {
        await client.query("ROLLBACK");
        return fail("Not enough in stock.");
      }
      await client.query("COMMIT");
      await sendOrderEmail(reference);
      return NextResponse.json({ ok: true });
    }

    await client.query("COMMIT");

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: user.email,
        amount: Math.round(total * 100), // kobo
        reference,
        subaccount,
        bearer: "subaccount", // seller pays the Paystack fee
        // localspace gets its 2%, in kobo
        transaction_charge: Math.round(fees.commission * 100),
        callback_url: `${new URL(req.url).origin}/api/orders/verify`,
      }),
    });
    const paystack = await res.json();

    if (!res.ok || !paystack.status) {
      console.error("PAYSTACK INIT ERROR:", paystack);
      return fail("Could not start payment.", 502);
    }

    return NextResponse.json({ url: paystack.data.authorization_url });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("ORDER ERROR:", error);
    return fail("Could not place order.", 500);
  } finally {
    client.release();
  }
}