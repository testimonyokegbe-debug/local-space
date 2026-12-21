import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Briefcase } from "lucide-react";
import { pool } from "@/lib/db";
import ServiceNavbar from "@/components/ServiceNavbar";
import ItemResultCard from "@/components/ItemResultCard";

async function BusinessList({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q: rawQ = "" } = await searchParams;
  const query = rawQ.trim();
  const term = `%${query.replace(/[\\%_]/g, "\\$&")}%`;

  // businesses: all of them, or only those whose name/category match
  const { rows: businesses } = await pool.query(
    `SELECT id, name, category, logo_url, business_mode
     FROM stores
     WHERE is_created = true AND seller_type = 'service'
       AND ($1 = '' OR name ILIKE $2 OR category ILIKE $2)
     ORDER BY created_at DESC`,
    [query, term]
  );

  // matching services themselves (only when searching)
  const { rows: items } = query
    ? await pool.query(
        `SELECT i.*, s.name AS business_name
         FROM services i
         JOIN stores s ON s.id = i.store_id
         WHERE s.is_created = true
           AND (s.seller_type = 'service' OR s.business_mode = 'duo')
           AND i.name ILIKE $1
         ORDER BY i.id DESC`,
        [term]
      )
    : { rows: [] as any[] };

  if (businesses.length === 0 && items.length === 0) {
    return (
      <p className="mt-12 text-center text-neutral-400">
        {query
          ? `No services found for "${query}".`
          : "No service providers yet. Check back soon."}
      </p>
    );
  }

  return (
    <>
      {items.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-[#c4b5fd]">Services</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <ItemResultCard
                key={i.id}
                item={i}
                href={`/Service/${i.store_id}`}
              />
            ))}
          </div>
        </section>
      )}

      {businesses.length > 0 && (
        <section className="mt-10">
          {query && (
            <h2 className="text-xl font-semibold text-[#c4b5fd]">
              Businesses
            </h2>
          )}
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((b) => (
              <Link
                key={b.id}
                href={`/Service/${b.id}`}
                className="flex flex-col gap-6 rounded-2xl bg-[#2e2a7a] p-4"
              >
                <div className="flex min-h-12 items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white">
                      <Briefcase size={22} className="text-[#1e1b4b]" />
                    </div>

                    {b.business_mode === "duo" && (
                      <span className="rounded-full border border-[#c4b5fd]/50 px-2.5 py-0.5 text-xs font-medium text-[#c4b5fd]">
                        Duo
                      </span>
                    )}
                  </div>

                  {b.logo_url && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                      <Image
                        src={b.logo_url}
                        alt={b.name}
                        width={48}
                        height={48}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate rounded-full bg-[#f59e0b] px-3 py-1 text-sm font-semibold text-[#1e1b4b]">
                    {b.name}
                  </span>

                  {b.category && (
                    <p className="min-w-0 truncate text-sm text-[#c4b5fd]">
                      {b.category}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function ServicePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <>
      <ServiceNavbar />
      <main className="min-h-screen px-6 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold md:text-5xl">
            Welcome to <span className="text-[#c4b5fd]">LocalSpace Services</span>
          </h1>
          <p className="mt-3 max-w-2xl text-neutral-300">
            Find trusted local professionals, compare services and prices, and
            book the right person for the job.
          </p>

          <Suspense
            fallback={
              <p className="mt-12 text-center text-neutral-400">
                Loading services...
              </p>
            }
          >
            <BusinessList searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}