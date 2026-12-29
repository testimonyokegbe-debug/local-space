// Save as: app/seller/bookings/page.tsx
"use client";

import { Suspense, useEffect, useState } from "react";
import { useCurrentBusiness } from "@/hooks/useCurrentBusiness";

type Row = {
  key: string; type: "booking" | "order"; title: string; customer: string;
  phone: string; email: string | null; when: string; place: string;
  notes: string | null; quantity: number; fare: number; total: number;
  paid: boolean; method: string; status: string; ref: string | null; created: string;
};

const money = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const TABS = ["all", "booking", "order"] as const;
const NAMES = { all: "All", booking: "Bookings", order: "Orders" };

function Bookings() {
  const { current } = useCurrentBusiness();
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState("");
  const [message, setMessage] = useState("Loading...");
  const storeId = current?.id;

  useEffect(() => {
    if (!storeId) return;
    setMessage("Loading...");
    fetch(`/api/seller/bookings?storeId=${storeId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setRows(data);
        setMessage("");
      })
      .catch(() => setMessage("Could not load. Refresh the page."));
  }, [storeId]);

  const word = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (tab === "all" || r.type === tab) &&
      `${r.customer} ${r.title} ${r.phone} ${r.ref}`.toLowerCase().includes(word)
  );

  return (
    <div className="min-w-0 flex-1 p-4 text-white md:p-6">
      <h1 className="text-2xl font-bold">Bookings & Orders</h1>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search customer, item or phone"
        className="mt-4 w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm outline-none"
      />

      <div className="mt-3 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-1 text-sm ${
              tab === t ? "border-[#f59e0b] bg-[#f59e0b] text-[#1e1b4b]" : "border-white/20"
            }`}
          >
            {NAMES[t]}
          </button>
        ))}
      </div>

      {message && <p className="mt-4 text-sm text-white/70">{message}</p>}
      {!message && !shown.length && <p className="mt-4 text-sm text-white/70">Nothing here yet.</p>}

      <div className="mt-4 flex flex-col gap-3">
        {shown.map((r) => (
          <div key={r.key} className="rounded-xl border border-white/10 bg-[#1a1745] p-4 text-sm">
            <button
              onClick={() => setOpen(open === r.key ? "" : r.key)}
              className="flex w-full items-start justify-between gap-3 text-left"
            >
              <span>
                <span className="block font-semibold">{r.title}</span>
                <span className="text-white/70">{r.customer} · {r.when}</span>
              </span>
              <span className="text-right">
                <span className="block font-bold text-[#f59e0b]">{money(r.total)}</span>
                <span className={r.paid ? "text-green-300" : "text-amber-300"}>
                  {r.paid ? "Paid" : "Not paid"}
                </span>
              </span>
            </button>

            {open === r.key && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-white/85">
                <p>Type: {r.type === "booking" ? "Service booking" : "Product order"}</p>
                <p>Phone: {r.phone}</p>
                <p>Email: {r.email ?? "Not given"}</p>
                <p>Location: {r.place}</p>
                <p>Quantity: {r.quantity}</p>
                {r.notes && <p className="break-words">Request: {r.notes}</p>}
                <p>Transport / delivery: {money(r.fare)}</p>
                <p>Payment method: {r.method}</p>
                <p>Status: {r.status?.replace("_", " ")}</p>
                <p>Date made: {new Date(r.created).toLocaleString("en-GB")}</p>
                <p className="break-all text-xs text-white/50">Ref: {r.ref ?? "None"}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Bookings />
    </Suspense>
  );
}