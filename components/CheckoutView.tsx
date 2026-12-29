// Replace: components/CheckoutView.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { onlineFees } from "@/lib/fee";
import { useRouter, useSearchParams } from "next/navigation";

type Product = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string | null;
  details: string;
  description: string;
  delivery: Record<string, unknown>;
};

type Variant = {
  id: string;
  name: string;
  price: number | null;
  quantity: number;
  image: string | null;
};

const card = "rounded-xl border border-white/10 bg-[#1b1744] p-5";
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const option = (on: boolean) =>
  `flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${
    on ? "border-[#f59e0b] bg-[#f59e0b]/10" : "border-white/10"
  }`;

// Turns the seller's saved delivery rates into choices
function deliveryOptions(delivery: Record<string, unknown>) {
  const options: { key: string; label: string; fee: number }[] = [];

  for (const [key, value] of Object.entries(delivery)) {
    if (/pickup/i.test(key)) {
      if (value === true || value === "true") {
        options.push({ key, label: "Store pickup", fee: 0 });
      }
      continue;
    }
    const fee = Number(value);
    if (!fee) continue;

    const label = /local|city/i.test(key)
      ? "Doorstep delivery (same city)"
      : /outskirt|distant/i.test(key)
        ? "Outskirts delivery"
        : /inter/i.test(key)
          ? "Interstate delivery"
          : key;
    options.push({ key, label, fee });
  }

  return options;
}

export default function CheckoutView({
  storeId,
  product,
  variants,
}: {
  storeId: string;
  product: Product;
  variants: Variant[];
}) {
  const options = deliveryOptions(product.delivery);
  const [variantId, setVariantId] = useState(
    (variants.find((v) => v.quantity > 0) ?? variants[0])?.id
  );
  const [qty, setQty] = useState(1);
  // quantity picked for each sub product
  const [qtys, setQtys] = useState<Record<string, number>>(() =>
    variantId && variants.some((v) => v.id === variantId && v.quantity > 0)
      ? { [variantId]: 1 }
      : {}
  );
  const [deliveryKey, setDeliveryKey] = useState(options[0]?.key);
  const router = useRouter();
  const result = useSearchParams().get("order");
  const [notice, setNotice] = useState(
    result === "paid"
      ? "Payment successful. Your order is placed."
      : result
        ? "Payment was not confirmed. If you were debited, don’t pay again. Contact support."
        : ""
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [method, setMethod] = useState<"online" | "pod">("online");
  const [busy, setBusy] = useState(false);

  const variant = variants.find((v) => v.id === variantId);
  const price = variant?.price ?? product.price;
  const stock = variant ? variant.quantity : product.quantity;
  const image = variant?.image || product.image;
  const delivery = options.find((o) => o.key === deliveryKey);
  const lines =
    variants.length > 0
      ? variants
          .filter((v) => qtys[v.id] > 0)
          .map((v) => ({ id: v.id, name: v.name, qty: qtys[v.id], price: v.price ?? product.price }))
      : [{ id: "", name: "", qty: stock > 0 ? qty : 0, price }];
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);

  const change = (v: Variant, step: number) => {
    setVariantId(v.id);
    setQtys((prev) => ({
      ...prev,
      [v.id]: Math.max(0, Math.min(v.quantity, (prev[v.id] ?? 0) + step)),
    }));
  };
  const serviceFee =
    onlineFees(subtotal, delivery?.fee ?? 0)[method === "online" ? "serviceFee" : "commission"];
  const total = subtotal + (delivery?.fee ?? 0) + serviceFee;
  const needsAddress = delivery && !/pickup/i.test(delivery.key);

  const placeOrder = async () => {
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          items: lines.map((l) => ({ variantId: l.id, qty: l.qty })),
          qty,
          deliveryKey,
          name,
          phone,
          address,
          paymentMethod: method,
        }),
      });
      const data = await res.json();

      if (!res.ok) setNotice(data.error);
      else if (data.url) {
        window.location.href = data.url; // go to Paystack
        return;
      } else {
        setNotice("Order placed. Pay when you receive it.");
        router.refresh();
      }
    } catch {
      setNotice("Network error. Try again.");
    }
    setBusy(false);
  };

  const field = "w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm";

  const stepper = (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/5 px-3 py-1">
      <button type="button" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>
        −
      </button>
      <span>{qty}</span>
      <button type="button" aria-label="Increase quantity" onClick={() => setQty(Math.max(1, Math.min(stock, qty + 1)))}>
        +
      </button>
    </div>
  );

  return (
    <main className="min-h-screen px-6 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center gap-4">
          <Link
            href={`/store/${storeId}`}
            className="rounded-lg border border-[#f59e0b]/40 bg-[#1e1b4b] px-4 py-2 text-sm font-medium text-[#f59e0b] hover:bg-[#2e2a7a]"
          >
            ← Back to Store
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Complete Your Order • Checkout</h1>
            <p className="text-sm text-neutral-400">Order and delivery details</p>
          </div>
        </header>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-5">
            <section className={card}>
              <h2 className="font-bold">
                1. {variants.length > 0 ? "Product & Sub-Product" : "Product"}
              </h2>

              <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                {image && (
                  <img src={image} alt={product.name} className="h-44 w-44 shrink-0 rounded-lg bg-white object-contain" />
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold">{product.name}</h3>
                  <p className="text-lg font-bold text-[#c4b5fd]">{naira(price)}</p>

                  {variants.length > 0 ? (
                    <>
                      <p className="mb-2 mt-3 text-xs font-semibold">Select Sub-Product / Variant</p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {variants.map((v) => {
                          const on = qtys[v.id] > 0;
                          return (
                            <div
                              key={v.id}
                              className={`rounded-lg border p-2 text-xs ${on ? "border-[#f59e0b] bg-[#f59e0b]/10" : "border-white/10"}`}
                            >
                              <button
                                type="button"
                                disabled={v.quantity < 1}
                                aria-pressed={on}
                                onClick={() => (on ? setVariantId(v.id) : change(v, 1))}
                                className="w-full text-left disabled:opacity-40"
                              >
                                {v.image && (
                                  <img src={v.image} alt="" className="mb-2 h-16 w-full rounded bg-white object-contain" />
                                )}
                                <span className="block font-semibold">{v.name}</span>
                                <span className="block">{naira(v.price ?? product.price)}</span>
                                <span className={on ? "text-[#f59e0b]" : "text-neutral-400"}>
                                  {on ? "Selected • " : ""}
                                  {v.quantity} available
                                </span>
                              </button>
                              {on && (
                                <div className="mt-2 flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-1">
                                  <button type="button" aria-label={`Fewer ${v.name}`} onClick={() => change(v, -1)}>−</button>
                                  <span>{qtys[v.id]}</span>
                                  <button type="button" aria-label={`More ${v.name}`} onClick={() => change(v, 1)}>+</button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="mt-3 w-32">
                      {stepper}
                      <p className="mt-1 text-xs text-neutral-400">{stock} available</p>
                    </div>
                  )}

                  {(product.details || product.description) && (
                    <details open className="mt-4 border-t border-white/10 pt-3 text-xs">
                      <summary className="cursor-pointer font-semibold">Product Details & Description</summary>
                      <p className="mt-2 whitespace-pre-line text-neutral-400">{product.details}</p>
                      <p className="mt-2 whitespace-pre-line text-neutral-300">{product.description}</p>
                    </details>
                  )}
                </div>
              </div>
            </section>

            <div className="grid gap-5 md:grid-cols-2">
              <section className={card}>
                <h2 className="font-bold">2. Delivery Method</h2>
                <div className="mt-3 space-y-2">
                  <input aria-label="Full name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
                  <input aria-label="Phone number" type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
                  {options.length === 0 && (
                    <p className="text-sm text-neutral-400">This seller hasn’t set delivery rates yet.</p>
                  )}
                  {options.map((o) => (
                    <label key={o.key} className={option(o.key === deliveryKey)}>
                      <input type="radio" name="delivery" checked={o.key === deliveryKey} onChange={() => setDeliveryKey(o.key)} className="accent-[#f59e0b]" />
                      <span className="flex-1">{o.label}</span>
                      <span>{o.fee ? naira(o.fee) : "Free"}</span>
                    </label>
                  ))}
                </div>
                {needsAddress && (
                  <textarea aria-label="Delivery address" placeholder="Delivery address" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} className={`${field} mt-3`} />
                )}
              </section>

              <section className={card}>
                <h2 className="font-bold">3. Payment Method</h2>
                <div className="mt-3 space-y-2">
                  {([["online", "Pay online (Paystack)"], ["pod", "Pay on Delivery (POD)"]] as const).map(([value, label]) => (
                    <label key={value} className={option(method === value)}>
                      <input type="radio" name="payment" checked={method === value} onChange={() => setMethod(value)} className="accent-[#f59e0b]" />
                      {label}
                    </label>
                  ))}
                </div>
              </section>
            </div>
          </div>

          <aside className={`${card} lg:sticky lg:top-6`}>
            <h2 className="font-bold">Order Receipt & Invoice</h2>
            <p className="mt-3 border-t border-white/10 pt-3 text-xs text-neutral-400">
              RECEIPT SUMMARY • Ref: LS-{product.id.slice(0, 5).toUpperCase()}
            </p>
            <p className="mt-3 text-sm font-semibold">{product.name}</p>
            {variants.length > 0 &&
              lines.map((l) => (
                <p key={l.id} className="text-xs text-[#f59e0b]">
                  {l.qty}x {l.name} • {naira(l.price * l.qty)}
                </p>
              ))}
            <dl className="mt-3 space-y-2 border-t border-white/10 pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal ({count}x)</dt>
                <dd>{naira(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Delivery Fee</dt>
                <dd>{delivery ? naira(delivery.fee) : "Not set"}</dd>
              </div>
              {serviceFee > 0 && (
                <div className="flex justify-between">
                  <dt>Service fee</dt>
                  <dd>{naira(serviceFee)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-bold">
                <dt>Total Amount</dt>
                <dd className="text-[#f59e0b]">{naira(total)}</dd>
              </div>
            </dl>
            <button
              type="button"
              disabled={busy || count < 1 || !delivery}
              onClick={placeOrder}
              className="mt-4 w-full rounded-lg bg-[#f59e0b] py-3 font-semibold text-[#1e1b4b] hover:bg-amber-400 disabled:opacity-40"
            >
              {count < 1
                ? "Choose an item"
                : busy
                  ? "Please wait..."
                  : `${method === "online" ? "Pay" : "Place Order •"} ${naira(total)} →`}
            </button>
            {notice && <p className="mt-2 text-sm text-amber-300">{notice}</p>}
          </aside>
        </div>
      </div>
    </main>
  );
}