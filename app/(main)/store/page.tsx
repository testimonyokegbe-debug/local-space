import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { pool } from "@/lib/db";
import { assets } from "@/lib/assets";
import StoreNavbar from "@/components/StoreNavbar";
import ItemResultCard from "@/components/ItemResultCard";
import { categories } from "@/components/seller/types";

type StoreRow = {
  id: number;
  name: string;
  category: string | null;
  logo_url: string | null;
  business_mode: string | null;
  product_count: number;
  previews: string[] | null;
};

type SearchParams = Promise<{ q?: string; category?: string }>;

const countLabel = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

function StoreCard({ s }: { s: StoreRow }) {
  const previews = s.previews ?? [];
  // products not shown as pictures
  const extra = s.product_count - previews.length;

  return (
    <Link
      href={`/store/${s.id}`}
      className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#2e2a7a] p-5 transition hover:border-[#f59e0b]/50"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
          {s.logo_url ? (
            <Image
              src={s.logo_url}
              alt={s.name}
              width={64}
              height={64}
              className="h-full w-full object-cover"
            />
          ) : (
            <Image src={assets.store} alt="Store" width={24} height={24} />
          )}
        </div>

        <div className="min-w-0">
          <h3 className="truncate text-xl font-bold text-white">{s.name}</h3>
          <p className="mt-0.5 text-xs text-neutral-300">
            {countLabel(s.product_count)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {s.category && (
              <span className="rounded-md border border-[#c4b5fd]/30 bg-white/5 px-2 py-0.5 text-[11px] text-[#c4b5fd]">
                {s.category}
              </span>
            )}
            {s.business_mode === "duo" && (
              <span className="rounded-full border border-[#c4b5fd]/50 px-2 py-0.5 text-[11px] font-medium text-[#c4b5fd]">
                Duo
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/10 pt-4">
        <div>
          {previews.length > 0 ? (
            <>
              <p className="mb-2 text-xs font-medium text-neutral-300">
                Preview items
              </p>
              <div className="flex gap-2">
                {previews.map((img, i) => (
                  <div
                    key={i}
                    className="h-10 w-10 rounded-lg border border-white/10 bg-white/10 bg-cover bg-center"
                    style={{ backgroundImage: `url("${img}")` }}
                  />
                ))}
                {extra > 0 && (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/10 text-xs font-semibold text-white">
                    +{extra}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-neutral-400">No preview yet</p>
          )}
        </div>

        <span className="shrink-0 rounded-lg bg-[#f59e0b] px-4 py-2 text-sm font-semibold text-[#1e1b4b]">
          Browse Shop
        </span>
      </div>
    </Link>
  );
}
async function StoreContent({ searchParams }: { searchParams: SearchParams }) {
  const { q: rawQ = "", category: rawCat = "" } = await searchParams;
  const q = rawQ.trim();
  const category = rawCat.trim();

  // escape % and _ so they're searched as normal characters
  const term = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const { rows: storeRows } = await pool.query(
    `SELECT s.id, s.name, s.category, s.logo_url, s.business_mode,
            (SELECT COUNT(*)::int FROM products p WHERE p.store_id = s.id) AS product_count,
            ARRAY(
              SELECT p.image FROM products p
              WHERE p.store_id = s.id AND p.image IS NOT NULL AND p.image <> ''
              ORDER BY p.created_at DESC
              LIMIT 3
            ) AS previews
     FROM stores s
     WHERE s.is_created = true AND s.seller_type = 'store'
       AND ($3 = '' OR s.category = $3)
       AND ($1 = '' OR s.name ILIKE $2 OR s.category ILIKE $2)
     ORDER BY product_count DESC, s.created_at DESC`,
    [q, term, category]
  );
  const stores: StoreRow[] = storeRows;

  // matching products themselves (only when searching)
  const { rows: items } = q
    ? await pool.query(
        `SELECT i.*, s.name AS business_name
         FROM products i
         JOIN stores s ON s.id = i.store_id
         WHERE s.is_created = true
           AND (s.seller_type = 'store' OR s.business_mode = 'duo')
           AND i.name ILIKE $1
         ORDER BY i.id DESC`,
        [term]
      )
    : { rows: [] as any[] };

  // chip links keep the search text and swap the category
  const chipHref = (cat: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (cat) p.set("category", cat);
    const str = p.toString();
    return str ? `/store?${str}` : "/store";
  };

  const chips = [{ label: "All Categories", value: "" }].concat(
    categories.map((c: string) => ({ label: c, value: c }))
  );

  return (
    <>
      <div className="-mx-6 mt-8 flex gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {chips.map((c) => (
          <Link
            key={c.label}
            href={chipHref(c.value)}
            className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${
              category === c.value
                ? "border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#1e1b4b]"
                : "border-white/20 bg-white/5 text-white hover:bg-white/10"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      {stores.length === 0 && items.length === 0 && (
        <p className="mt-12 text-center text-neutral-400">
          {q || category
            ? `No stores found${q ? ` for "${q}"` : ""}${
                category ? ` in ${category}` : ""
              }.`
            : "No stores yet. Check back soon."}
        </p>
      )}

      {items.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-[#c4b5fd]">Products</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <ItemResultCard
                key={i.id}
                item={i}
                href={`/store/${i.store_id}`}
              />
            ))}
          </div>
        </section>
      )}

      {stores.length > 0 && (
        <section className="mt-6">
          {(q || category) && (
            <h2 className="mb-4 text-xl font-semibold text-[#c4b5fd]">
              Stores
            </h2>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stores.map((s) => (
              <StoreCard key={s.id} s={s} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function StorePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <StoreNavbar />
      <main className="min-h-screen px-6 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold md:text-5xl">
            Welcome to <span className="text-[#c4b5fd]">LocalSpace Store</span>
          </h1>
          <p className="mt-3 max-w-2xl text-neutral-300">
            Explore stores, discover unique products, and shop from businesses
            across the community.
          </p>

          <Suspense
            fallback={
              <p className="mt-12 text-center text-neutral-400">
                Loading stores...
              </p>
            }
          >
            <StoreContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}