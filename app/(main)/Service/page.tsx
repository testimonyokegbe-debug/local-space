import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { MapPin } from "lucide-react";
import { pool } from "@/lib/db";
import ServiceNavbar from "@/components/ServiceNavbar";
import ItemResultCard from "@/components/ItemResultCard";

type Params = Promise<{ q?: string }>;

// the cheapest price of one service (sub services included)
function lowestPrice(s: any): number | null {
  const variants: any[] = Array.isArray(s.variants) ? s.variants : [];
  const prices = (variants.length > 0 ? variants : [s])
    .map((v) => Number(v.price || s.price))
    .filter((n) => Number.isFinite(n) && n > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
}

async function BusinessList({ searchParams }: { searchParams: Params }) {
  const { q: rawQ = "" } = await searchParams;
  const query = rawQ.trim();
  const term = `%${query.replace(/[\\%_]/g, "\\$&")}%`;

  // all service businesses, or only those whose name/category match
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
           AND i.status = 'live'
         ORDER BY i.id DESC`,
        [term]
      )
    : { rows: [] as any[] };

  // the live services of these businesses, for the card details
  const { rows: services } = businesses.length
    ? await pool.query(
        `SELECT id, store_id, name, price, image, location, variants
         FROM services
         WHERE store_id = ANY($1) AND status = 'live'
         ORDER BY created_at DESC`,
        [businesses.map((b) => b.id)]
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
      {businesses.length > 0 && (
        <div className="mt-10 border-b border-white/10 text-sm">
          <span className="inline-block border-b-2 border-[#f59e0b] pb-2 font-semibold text-[#f59e0b]">
            All Services
          </span>
        </div>
      )}

      {items.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-[#c4b5fd]">Services</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <ItemResultCard key={i.id} item={i} href={`/Service/${i.store_id}`} />
            ))}
          </div>
        </section>
      )}

      {/* Business cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {businesses.map((b) => {
          const mine = services.filter((s) => String(s.store_id) === String(b.id));
          const cover = mine.find((s) => s.image)?.image;
          const location = mine.find((s) => s.location)?.location;
          const prices = mine
            .map(lowestPrice)
            .filter((n): n is number => n !== null);
          const first = mine[0];

          return (
            <div
              key={b.id}
              className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#24215c]"
            >
              <div
                className="h-32 bg-white/10 bg-cover bg-center"
                style={cover ? { backgroundImage: `url(${cover})` } : undefined}
              />

              <div className="relative flex flex-1 flex-col px-3 pb-3 pt-8">
                {/* round logo sitting on the cover */}
                <div className="absolute -top-6 left-3 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white text-lg font-bold text-[#1e1b4b]">
                  {b.logo_url ? (
                    <Image
                      src={b.logo_url}
                      alt={b.name}
                      width={48}
                      height={48}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    b.name.charAt(0).toUpperCase()
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{b.name}</h3>
                  <span className="rounded-full bg-[#f59e0b]/15 px-2 py-0.5 text-[10px] font-medium text-[#f59e0b]">
                    {b.business_mode === "duo" ? "Duo Business" : "Single Business"}
                  </span>
                </div>

                {b.category && (
                  <p className="mt-1 text-xs capitalize text-neutral-400">
                    {b.category}
                  </p>
                )}

                {location && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-neutral-400">
                    <MapPin size={12} className="shrink-0" />
                    {location}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {mine.slice(0, 3).map((s) => (
                    <span key={s.id} className="rounded bg-white/10 px-2 py-0.5 text-[11px]">
                      {s.name}
                    </span>
                  ))}
                </div>

                <p className="mt-3 text-xs text-neutral-300">
                  {prices.length > 0 ? (
                    <>
                      Services from{" "}
                      <span className="text-sm font-bold text-white">
                        ₦{Math.min(...prices).toLocaleString()}
                      </span>
                    </>
                  ) : (
                    "No services yet"
                  )}
                </p>

                <div className="mt-auto flex gap-2 pt-3">
                  {first && (
                    <Link
                      href={`/Service/${b.id}/service/${first.id}`}
                      className="flex-1 rounded-md bg-[#f59e0b] py-1.5 text-center text-xs font-semibold text-[#1e1b4b] hover:bg-amber-400"
                    >
                      Book Service
                    </Link>
                  )}
                  <Link
                    href={`/Service/${b.id}`}
                    className="flex-1 rounded-md border border-white/20 py-1.5 text-center text-xs font-semibold hover:bg-white/10"
                  >
                    View Services
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function ServicePage({ searchParams }: { searchParams: Params }) {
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