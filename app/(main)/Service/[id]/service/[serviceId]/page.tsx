import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pool } from "@/lib/db";
import ServiceView from "@/components/ServiceView";
import type { ViewService } from "@/components/ServiceView";

type Props = { params: Promise<{ id: string; serviceId: string }> };

// days can come back as a list or as text, so accept both
function normalizeDays(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);

  if (typeof raw === "string") {
    const text = raw.trim();

    if (text.startsWith("[")) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed.map(String);
      } catch {}
    }

    return text.split(",").map((d) => d.trim()).filter(Boolean);
  }

  return [];
}

const timeText = (t: unknown) => (t ? String(t).slice(0, 5) : null);

const numOrNull = (v: unknown) => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

async function ServiceDetail({ params }: Props) {
  const { id, serviceId } = await params;

  let business: { id: number } | undefined;

  try {
    const { rows } = await pool.query(
      `SELECT id FROM stores
       WHERE id = $1
         AND is_created = true
         AND (seller_type = 'service' OR business_mode = 'duo')`,
      [id]
    );
    business = rows[0];
  } catch {
    business = undefined;
  }

  if (!business) notFound();

  let service: ViewService | undefined;

  try {
    const { rows } = await pool.query(
      `SELECT id, name, price, image, days, time_from, time_to, variants
       FROM services
             WHERE id = $1 AND store_id = $2 AND status = 'live'`,
      [serviceId, business.id]
    );

    const s = rows[0];

    if (s) {
      const rawVariants: any[] = Array.isArray(s.variants) ? s.variants : [];

      service = {
        id: s.id,
        name: s.name,
        price: numOrNull(s.price),
        image: s.image,
        days: normalizeDays(s.days),
        timeFrom: timeText(s.time_from),
        timeTo: timeText(s.time_to),
        variants: rawVariants.map((v, i) => ({
          id: String(v.id ?? i),
          name: String(v.name ?? ""),
          price: numOrNull(v.price),
          priceTo: numOrNull(v.priceTo),
          description: String(v.description ?? ""),
          image: v.image ?? null,
        })),
      };
    }
  } catch {
    // a bad service id format lands here and shows the 404 page
    service = undefined;
  }

  if (!service) notFound();

  return (
    <main className="min-h-screen px-6 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <Link
          href={`/Service/${business.id}`}
          className="inline-flex items-center gap-2 rounded-lg border border-[#f59e0b]/40 bg-[#1e1b4b] px-4 py-2 text-sm font-medium text-[#f59e0b] transition hover:bg-[#2e2a7a]"
        >
          <span aria-hidden="true">←</span>
          Back to Service
        </Link>

        <h1 className="mt-6 text-3xl font-bold md:text-4xl">
          Book service: {service.name}
        </h1>

        <div className="mt-6">
          <ServiceView service={service} />
        </div>
      </div>
    </main>
  );
}

export default function ServiceItemPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <p className="mt-12 text-center text-neutral-400">Loading service...</p>
      }
    >
      <ServiceDetail params={params} />
    </Suspense>
  );
}