"use client";

import { useEffect, useState } from "react";

type Order = {
  id: string;
  product: string;
  variant: string | null;
  quantity: number;
  total: string;
  commission: string;
  customer_name: string;
  phone: string;
  address: string | null;
  payment_method: "online" | "pod";
  status: string;
  created_at: string;
};

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

// 0801... becomes 234801... for WhatsApp
const whatsapp = (phone: string) =>
  `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "234")}`;

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [notice, setNotice] = useState("Loading orders...");

  const load = () =>
    fetch("/api/seller/orders")
      .then((res) => res.json())
      .then((data) => {
        if (data.error) return setNotice(data.error);
        setOrders(data.orders);
        setNotice(data.orders.length ? "" : "No orders yet.");
      })
      .catch(() => setNotice("Could not load orders. Refresh the page."));

  useEffect(() => {
    load();
  }, []);

  const deliver = async (id: string) => {
    if (!window.confirm("Mark this order as delivered?")) return;
    const res = await fetch("/api/seller/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) load();
    else setNotice("Could not update the order.");
  };

  // commission collected in cash on delivered orders
  const owed = orders
    .filter((o) => o.payment_method === "pod" && o.status === "delivered")
    .reduce((sum, o) => sum + Number(o.commission), 0);

  return (
    <main className="min-h-screen px-6 py-8 text-white">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-2xl font-bold">Orders</h1>
        {owed > 0 && (
          <p className="rounded-lg border border-[#f59e0b]/40 p-3 text-sm text-[#f59e0b]">
            You owe localspace {naira(owed)} from Pay on Delivery orders.
          </p>
        )}
        {notice && <p className="text-sm text-neutral-400">{notice}</p>}

        {orders.map((o) => (
          <div key={o.id} className="rounded-xl border border-white/10 bg-[#1b1744] p-5 text-sm">
            <div className="flex justify-between gap-4">
              <p className="font-bold">
                {o.quantity}x {o.product}
                {o.variant ? ` (${o.variant})` : ""}
              </p>
              <p className="font-bold text-[#f59e0b]">{naira(Number(o.total))}</p>
            </div>
            <p className="mt-2">
              {o.customer_name} • {o.phone}
            </p>
            <p className="text-neutral-400">{o.address ?? "Store pickup"}</p>
            <p className="mt-2">
              {o.payment_method === "online" ? "Paid online" : "Collect cash on delivery"} •{" "}
              {o.status === "needs_refund" ? "Sold out, refund buyer" : o.status}
            </p>
            <p className="text-xs text-neutral-400">{new Date(o.created_at).toLocaleString()}</p>

            <div className="mt-3 flex gap-3">
              <a href={whatsapp(o.phone)} target="_blank" rel="noreferrer" className="rounded-lg border border-white/20 px-4 py-2">
                WhatsApp buyer
              </a>
              {o.status === "pending" && (
                <button type="button" onClick={() => deliver(o.id)} className="rounded-lg bg-[#f59e0b] px-4 py-2 font-semibold text-[#1e1b4b]">
                  Mark delivered
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}