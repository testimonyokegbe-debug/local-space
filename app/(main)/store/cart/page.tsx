"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Trash2 } from "lucide-react";
import { getCart, saveCart, type CartItem } from "@/lib/cart";

export default function CartPage() {
  const router = useRouter();
  const [items, setItems] = useState<CartItem[] | null>(null);

  useEffect(() => {
    setItems(getCart());
  }, []);

  const update = (next: CartItem[]) => {
    setItems(next);
    saveCart(next);
  };

  const change = (key: string, by: number) =>
    update(
      (items ?? []).map((i) =>
        i.key === key
          ? { ...i, quantity: Math.max(1, Math.min(i.quantity + by, i.stock)) }
          : i
      )
    );

  // go to the previous page, or to the stores if there isn't one
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/store");
  };

  const list = items ?? [];
  const total = list.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = list.reduce((sum, i) => sum + i.quantity, 0);
  const countText = `${count} ${count === 1 ? "item" : "items"}`;
  const step = "h-8 w-8 rounded-md border border-white/20 hover:bg-white/10";
  const card = "rounded-xl border border-white/10 bg-[#26235c] p-5";
  const columns = "sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_6rem_6rem] sm:items-center sm:gap-4";

  return (
    <main className="min-h-screen px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <button type="button" onClick={goBack} className="mb-4 text-sm text-[#f59e0b] hover:underline">
          ← Back
        </button>

        <h1 className="text-3xl font-bold text-[#f59e0b]">Shopping Cart</h1>
        {items !== null && <p className="text-sm text-neutral-300">Your Cart ({countText})</p>}

        {items === null ? (
          <p className="mt-8 text-neutral-300">Loading...</p>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-white/20 px-6 py-16 text-center">
            <p className="text-neutral-300">Your cart is empty.</p>
            <Link href="/store" className="mt-4 inline-block rounded-full bg-[#f59e0b] px-6 py-2 text-sm font-semibold text-[#1e1b4b]">
              Browse stores
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className={card}>
              <h2 className="font-semibold">Items in your cart</h2>

              <div className={`mt-4 hidden border-b border-white/10 pb-2 text-xs text-neutral-400 ${columns}`}>
                <span>Product</span>
                <span>Quantity</span>
                <span>Price</span>
                <span className="text-right">Total</span>
              </div>

              <ul>
                {items.map((i) => (
                  <li key={i.key} className={`flex flex-col gap-3 border-b border-white/10 py-4 last:border-0 ${columns}`}>
                    <div className="min-w-0">
                      <div className="flex gap-3">
                        <div
                          className="h-16 w-16 shrink-0 rounded-lg bg-white/10 bg-cover bg-center"
                          style={i.image ? { backgroundImage: `url("${i.image}")` } : undefined}
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold">{i.name}</h3>
                          <p className="text-xs text-neutral-400">Store: {i.storeName}</p>
                          {i.option && <p className="text-xs text-neutral-400">{i.option}</p>}
                        </div>
                      </div>
                      <button type="button" onClick={() => update(items.filter((x) => x.key !== i.key))} className="mt-3 flex items-center gap-1.5 text-xs text-red-300 hover:underline">
                        <Trash2 size={14} />
                        Remove
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                      <button type="button" className={step} onClick={() => change(i.key, -1)} aria-label="Reduce">−</button>
                      <span>{i.quantity}</span>
                      <button type="button" className={step} onClick={() => change(i.key, 1)} aria-label="Increase">+</button>
                    </div>

                    <p className="text-sm text-neutral-300">₦{i.price.toLocaleString()}</p>
                    <p className="font-bold text-[#f59e0b] sm:text-right">₦{(i.price * i.quantity).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className={card}>
              <h2 className="font-semibold">Order Summary</h2>

              <div className="mt-4 space-y-2 text-sm text-neutral-300">
                <p className="flex justify-between gap-3">
                  <span>Subtotal ({countText})</span>
                  <span className="text-white">₦{total.toLocaleString()}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span>Delivery / Shipping</span>
                  <span className="text-right text-white">Calculated at checkout</span>
                </p>
              </div>

              <p className="mt-4 flex justify-between border-t border-white/10 pt-4 font-bold">
                <span>Total</span>
                <span className="text-xl text-[#f59e0b]">₦{total.toLocaleString()}</span>
              </p>
              <p className="text-xs text-neutral-400">Delivery not included yet</p>

              {/* placeholder until checkout is built */}
              <button type="button" className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#f59e0b] py-3 text-sm font-semibold text-[#1e1b4b] hover:bg-amber-400">
                <Lock size={16} />
                Proceed to Checkout →
              </button>

              <Link href="/store" className="mt-4 block text-center text-sm text-[#f59e0b] hover:underline">
                ← Continue Shopping
              </Link>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}