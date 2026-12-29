// Save as: app/seller/dashboard/page.tsx
"use client";

import { Suspense, useEffect, useState } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCurrentBusiness } from "@/hooks/useCurrentBusiness";

type Point = { date: string; sales: number; profit: number; loss: number; sold: number; payments: number };

const RANGES = [
  [30, "30 days"],
  [90, "90 days"],
  [180, "6 months"],
  [365, "1 year"],
] as const;

const CHARTS = ["Bar", "Line", "Area", "Pie"] as const;

const SERIES = [
  ["sales", "Amount sold", "#f59e0b"],
  ["profit", "Profit", "#34d399"],
  ["loss", "Loss", "#f87171"],
] as const;

const money = (n: number) => `₦${n.toLocaleString("en-NG")}`;

const pill = (on: boolean) =>
  `rounded-full border px-4 py-1 text-sm ${
    on ? "border-[#f59e0b] bg-[#f59e0b] text-[#1e1b4b]" : "border-white/20"
  }`;

function Dashboard() {
  const { current } = useCurrentBusiness();
  const [days, setDays] = useState(30);
  const [chart, setChart] = useState<(typeof CHARTS)[number]>("Bar");
  const [data, setData] = useState<Point[]>([]);
  const [message, setMessage] = useState("Loading...");
  const storeId = current?.id;

  // the chart the seller picked last time
  useEffect(() => {
    try {
      const saved = localStorage.getItem("localspace_chart");
      const match = CHARTS.find((c) => c === saved);
      if (match) setChart(match);
    } catch {}
  }, []);

  const pickChart = (c: (typeof CHARTS)[number]) => {
    setChart(c);
    try {
      localStorage.setItem("localspace_chart", c);
    } catch {}
  };

  useEffect(() => {
    if (!storeId) return;
    setMessage("Loading...");
    fetch(`/api/seller/dashboard?storeId=${storeId}&days=${days}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setData(json);
        setMessage(json.length ? "" : "No paid sales in this period.");
      })
      .catch(() => {
        setData([]);
        setMessage("Could not load. Refresh the page.");
      });
  }, [storeId, days]);

  const sum = (key: "sales" | "profit" | "loss" | "sold" | "payments") =>
    data.reduce((n, d) => n + d[key], 0);

  const cards = [
    ["Amount sold", money(sum("sales"))],
    ["Profit (after fee)", money(sum("profit"))],
    ["Loss (refunds)", money(sum("loss"))],
    ["Products sold / booked", sum("sold")],
    ["Payments done", sum("payments")],
  ];

  // where the money went: these three add up to everything paid
  const slices = [
    { name: "Profit", value: sum("profit"), fill: "#34d399" },
    { name: "Local Space fee", value: sum("sales") - sum("profit"), fill: "#f59e0b" },
    { name: "Refunds", value: sum("loss"), fill: "#f87171" },
  ].filter((x) => x.value > 0);

  return (
    <div className="min-w-0 flex-1 p-4 text-white md:p-6">
      <h1 className="text-2xl font-bold">Seller’s Dashboard</h1>

      <div className="mt-4 flex flex-wrap gap-2">
        {RANGES.map(([value, label]) => (
          <button key={value} onClick={() => setDays(value)} className={pill(days === value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-white/10 bg-[#1a1745] p-4">
            <p className="text-xs text-white/60">{label}</p>
            <p className="mt-1 text-xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {message && <p className="mt-4 text-sm text-white/70">{message}</p>}

      <div className="mt-4 flex justify-end gap-2">
        {CHARTS.map((c) => (
          <button key={c} onClick={() => pickChart(c)} className={pill(chart === c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="mt-2 h-80 rounded-xl border border-white/10 bg-[#1a1745] p-3">
        <ResponsiveContainer width="100%" height="100%">
          {chart === "Pie" ? (
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" outerRadius="75%" />
            <Tooltip formatter={(value) => money(Number(value))} />
            <Legend />
          </PieChart>
          ) : (
          <ComposedChart data={data}>
            <CartesianGrid stroke="#ffffff1a" vertical={false} />
            <XAxis dataKey="date" stroke="#ffffff99" fontSize={11} padding={{ left: 30, right: 30 }} />
            <YAxis stroke="#ffffff99" fontSize={11} width={70} />
            <Tooltip contentStyle={{ background: "#1e1b4b", border: "none" }} />
            <Legend />
            {SERIES.map(([key, name, color]) =>
              chart === "Bar" ? (
                <Bar key={key} dataKey={key} name={name} fill={color} maxBarSize={28} radius={[4, 4, 0, 0]} />
              ) : chart === "Line" ? (
                <Line key={key} dataKey={key} name={name} stroke={color} strokeWidth={2} />
              ) : (
                <Area key={key} dataKey={key} name={name} stroke={color} fill={color} fillOpacity={0.2} dot />
              )
            )}
          </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}