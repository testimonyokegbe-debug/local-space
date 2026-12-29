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

type SearchParams = Promise<{
  q?: string;
  category?: string;
  sort?: string;
  view?: string;
}>;

// shown as buttons; every other category goes under "More Categories"
const MAIN_CATEGORIES = [
  "Electronics & Gadgets",
  "Fashion & Clothing",
  "Beauty & Personal Care",
  "Food & Drinks",
  "Home & Kitchen",
  "Automotive",
  "Arts & Crafts",
];

// only these strings ever reach ORDER BY
const SORTS: Record<string, { label: string; sql: string }> = {
  popular: { label: "Most products", sql: "product_count DESC, s.created_at DESC" },
  newest: { label: "Newest", sql: "s.created_at DESC" },
  name: { label: "Name (A–Z)", sql: "LOWER(s.name) ASC" },
};

const chipClass = (active: boolean) =>
  `whitespace-nowrap rounded-full border px-4 py-1.5 text-xs transition ${
    active
      ? "border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#1e1b4b]"
      : "border-white/15 bg-white/5 text-white hover:bg-white/10"
  }`;

const menuClass =
  "absolute z-20 mt-2 max-h-72 w-56 overflow-y-auto rounded-xl border border-white/15 bg-[#26235c] p-1 shadow-xl";

const menuItemClass = (active: boolean) =>
  `block rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${
    active ? "font-semibold text-[#f59e0b]" : "text-white"
  }`;

function StoreCard({ s, list }: { s: StoreRow; list: boolean }) {
  const previews = s.previews ?? [];
  // products not shown as pictures
  const extra = s.product_count - previews.length;

  return (
    <Link
      href={`/store/${s.id}`}
      className={`flex flex-col gap-4 rounded-xl border border-white/10 bg-[#26235c] p-4 transition hover:border-[#f59e0b]/50 ${
        list ? "sm:flex-row sm:items-center sm:justify-between" : ""
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
          {s.logo_url ? (
            <Image
              src={s.logo_url}
              alt={s.name}
              width={56}
              height={56}
              className="h-full w-full object-cover"
            />
          ) : (
            <Image src={assets.store} alt="Store" width={24} height={24} />
          )}
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-semibold text-white">{s.name}</h3>
          <p className="text-xs text-neutral-300">
            {s.product_count} {s.product_count === 1 ? "product" : "products"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {s.category && (
              <span className="rounded-md border border-[#c4b5fd]/30 bg-white/5 px-2 py-0.5 text-[11px] text-[#c4b5fd]">
                {s.category}
              </span>
            )}
            {s.business_mode === "duo" && (
              <span className="rounded-md border border-[#c4b5fd]/50 px-2 py-0.5 text-[11px] text-[#c4b5fd]">
                Duo
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        className={
          list ? "" : "mt-auto border-t border-white/10 pt-3"
        }
      >
        <p className="mb-2 text-xs text-neutral-300">
          {previews.length > 0 ? "Preview items" : "No preview yet"}
        </p>
        <div className="flex h-9 gap-2">
          {previews.map((img, i) => (
            <div
              key={i}
              className="h-9 w-9 rounded-md border border-white/10 bg-white bg-cover bg-center"
              style={{ backgroundImage: `url("${img}")` }}
            />
          ))}
          {extra > 0 && previews.length > 0 && (
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-xs font-semibold">
              +{extra}
            </div>
          )}
        </div>
      </div>

      <span
        className={`rounded-md bg-[#f59e0b] px-4 py-2 text-center text-sm font-semibold text-[#1e1b4b] ${
          list ? "shrink-0" : "w-full"
        }`}
      >
        Browse Shop
      </span>
    </Link>
  );
}

async function StoreContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const category = (params.category ?? "").trim();
  const sort = Object.hasOwn(SORTS, params.sort ?? "") ? params.sort! : "popular";
  const list = params.view === "list";

  // escape % and _ so they're searched as normal characters
  const term = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  // drafts are hidden from customers
  const { rows: storeRows } = await pool.query(
    `SELECT s.id, s.name, s.category, s.logo_url, s.business_mode,
            (SELECT COUNT(*)::int FROM products p
              WHERE p.store_id = s.id
                AND (to_jsonb(p)->>'status') IS DISTINCT FROM 'draft') AS product_count,
            ARRAY(
              SELECT p.image FROM products p
              WHERE p.store_id = s.id AND p.image IS NOT NULL AND p.image <> ''
                AND (to_jsonb(p)->>'status') IS DISTINCT FROM 'draft'
              ORDER BY p.created_at DESC
              LIMIT 3
            ) AS previews
     FROM stores s
     WHERE s.is_created = true AND s.seller_type = 'store'
       AND ($3 = '' OR s.category = $3)
       AND ($1 = '' OR s.name ILIKE $2 OR s.category ILIKE $2)
     ORDER BY ${SORTS[sort].sql}`,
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
           AND (to_jsonb(i)->>'status') IS DISTINCT FROM 'draft'
           AND i.name ILIKE $1
         ORDER BY i.id DESC`,
        [term]
      )
    : { rows: [] as any[] };

  // links keep the current search and filters, changing only what's passed in
  const href = (changes: Record<string, string>) => {
    const next = {
      q,
      category,
      sort: sort === "popular" ? "" : sort,
      view: list ? "list" : "",
      ...changes,
    };
    const p = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => value && p.set(key, value));
    const str = p.toString();
    return str ? `/store?${str}` : "/store";
  };

  const all: string[] = [...categories];
  const main = MAIN_CATEGORIES.filter((c) => all.includes(c));
  const more = all.filter((c) => !main.includes(c));
  // closes the dropdowns after a choice is made
  const menuKey = `${category}-${sort}`;

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-3 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <Link href={href({ category: "" })} className={chipClass(category === "")}>
            All Categories
          </Link>
          {main.map((c) => (
            <Link key={c} href={href({ category: c })} className={chipClass(category === c)}>
              {c}
            </Link>
          ))}

          <details key={menuKey} className="relative">
            <summary
              className={`${chipClass(more.includes(category))} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
            >
              {more.includes(category) ? category : "More Categories"} ▾
            </summary>
            <div className={`${menuClass} left-0`}>
              {more.map((c) => (
                <Link key={c} href={href({ category: c })} className={menuItemClass(category === c)}>
                  {c}
                </Link>
              ))}
            </div>
          </details>
        </div>

        <div className="flex items-center gap-2 border-white/10 lg:border-l lg:pl-4">
          <details key={menuKey} className="relative">
            <summary className="cursor-pointer list-none whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10 [&::-webkit-details-marker]:hidden">
              ⚙ Filter &amp; Sort ▾
            </summary>
            <div className={`${menuClass} left-0 lg:left-auto lg:right-0`}>
              {Object.entries(SORTS).map(([key, value]) => (
                <Link key={key} href={href({ sort: key })} className={menuItemClass(sort === key)}>
                  {value.label}
                </Link>
              ))}
              <Link href="/store" className={menuItemClass(false)}>
                Clear all
              </Link>
            </div>
          </details>

          <Link
            href={href({ view: list ? "" : "list" })}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10"
            aria-label={list ? "Show as grid" : "Show as list"}
            title={list ? "Grid view" : "List view"}
          >
            {list ? "▦" : "☰"}
          </Link>
        </div>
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
          <h2 className="text-xl font-semibold">Products</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <ItemResultCard key={i.id} item={i} href={`/store/${i.store_id}`} />
            ))}
          </div>
        </section>
      )}

      {stores.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">
            {q || category ? "Stores" : "Featured Stores"}
          </h2>
          <p className="text-xs text-neutral-400">
            Showing {stores.length} active local{" "}
            {stores.length === 1 ? "store" : "stores"}
          </p>
          <div
            className={`mt-4 grid grid-cols-1 gap-4 ${
              list ? "" : "sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {stores.map((s) => (
              <StoreCard key={s.id} s={s} list={list} />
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