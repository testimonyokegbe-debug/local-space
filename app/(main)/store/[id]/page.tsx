import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LayoutGrid, List, MapPin, MessageCircle } from "lucide-react";
import { pool } from "@/lib/db";
import StorePageNavbar from "@/components/StorePageNavbar";
import ShareStoreButton from "@/components/ShareStoreButton";
import AddToCartButton from "@/components/AddToCartButton";

type StoreRow = {
  id: number;
  name: string;
  description: string | null;
  logo_url: string | null;
  business_mode: string | null;
  location: string | null;
  phone: string | null;
  slug: string | null;
};

type Product = {
  id: string;
  name: string;
  price: number;
  image: string | null;
  category: string;
  stock: number;
  options: { name: string; price: number; image: string | null; stock: number }[];
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; view?: string }>;
};

async function StoreDetail({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const search = (query.q ?? "").trim();
  const list = query.view === "list";

  let store: StoreRow | undefined;

  try {
    // a store business, or a duo business (duo has both sections)
    const { rows } = await pool.query(
      `SELECT id, name, description, logo_url, business_mode, slug,
              to_jsonb(s)->>'location' AS location,
              to_jsonb(s)->>'phone' AS phone
       FROM stores s
       WHERE (slug = $1 OR id::text = $1)
         AND is_created = true
         AND (seller_type = 'store' OR business_mode = 'duo')`,
      [id]
    );
    store = rows[0];
  } catch {
    // a bad id format lands here and shows the 404 page
    store = undefined;
  }

  if (!store) notFound();

  // old number links like /store/16 move to the name link
  if (store.slug && id !== store.slug) {
    const p = new URLSearchParams();
    if (search) p.set("q", search);
    if (list) p.set("view", "list");
    const str = p.toString();
    redirect(`/store/${store.slug}${str ? `?${str}` : ""}`);
  }

  const isDuo = store.business_mode === "duo";

  let products: Product[] = [];

  try {
    const { rows } = await pool.query(
      `SELECT id, name, price, image, details, quantity
       FROM products
       WHERE store_id = $1
         AND status = 'live'
         AND ($2 = '' OR name ILIKE '%' || $2 || '%')
       ORDER BY created_at DESC`,
      [store.id, search]
    );

    const { rows: variants } = await pool.query(
      `SELECT product_id, name, price, image, quantity FROM product_variants
       WHERE product_id = ANY($1::uuid[])
       ORDER BY position, created_at`,
      [rows.map((r) => r.id)]
    );

    // Postgres sends price back as text, so convert it to a number
    products = rows.map((r) => ({
      id: r.id,
      name: r.name,
      price: Number(r.price),
      image: r.image,
      category: /^Category: (.+)$/m.exec(r.details ?? "")?.[1] ?? "",
      stock: r.quantity,
      options: variants
        .filter((v) => v.product_id === r.id)
        .map((v) => ({
          name: v.name,
          price: Number(v.price ?? r.price),
          image: v.image,
          stock: v.quantity,
        })),
    }));
  } catch (err) {
    console.error(err);
  }

  // the view buttons keep the current search
  const href = (view: string) => {
    const p = new URLSearchParams();
    if (search) p.set("q", search);
    if (view) p.set("view", view);
    const str = p.toString();
    const base = `/store/${store.slug ?? store.id}`;
    return str ? `${base}?${str}` : base;
  };

  // WhatsApp needs the country code instead of the leading 0
  const digits = (store.phone ?? "").replace(/\D/g, "").replace(/^0/, "234");

  const viewClass = (active: boolean) =>
    `rounded-md p-1.5 ${active ? "bg-[#f59e0b] text-[#1e1b4b]" : "text-white hover:bg-white/10"}`;

  return (
    <>
      <StorePageNavbar logoUrl={store.logo_url} storeName={store.name} />

      <main className="min-h-screen px-6 py-8 text-white">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm text-neutral-300">
            <Link href="/store" className="text-[#f59e0b] hover:underline">
              ← Back to Stores
            </Link>{" "}
            / {store.name}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              {store.logo_url && (
                <div
                  className="h-16 w-16 shrink-0 rounded-xl border border-white/10 bg-white bg-cover bg-center"
                  style={{ backgroundImage: `url("${store.logo_url}")` }}
                />
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-bold">{store.name}</h1>
                  <span className="rounded-full bg-[#f59e0b]/15 px-3 py-0.5 text-xs font-medium text-[#f59e0b]">
                    Store
                  </span>
                  <span className="rounded-full border border-[#c4b5fd]/50 px-3 py-0.5 text-xs font-medium text-[#c4b5fd]">
                    {isDuo ? "Duo business" : "Single business"}
                  </span>
                </div>

                {store.description && (
                  <p className="mt-1 text-sm text-neutral-300">{store.description}</p>
                )}

                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                  {products.length} {products.length === 1 ? "Product" : "Products"}
                  {store.location && (
                    <span className="flex items-center gap-1">
                      • <MapPin size={12} /> {store.location}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {digits && (
                <a
                  href={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-lg border border-[#f59e0b] px-4 py-2 text-sm font-medium text-[#f59e0b] hover:bg-[#f59e0b]/10"
                >
                  <MessageCircle size={16} />
                  Message Shop
                </a>
              )}
              <ShareStoreButton name={store.name} />
            </div>
          </div>

          {/* Duo only: switch between this business's products and services */}
          {isDuo && (
            <div className="mt-6 inline-flex gap-1 rounded-full border border-[#c4b5fd]/40 p-1">
              <span className="rounded-full bg-[#f59e0b] px-5 py-1.5 text-sm font-semibold text-[#1e1b4b]">
                Products
              </span>
              <Link
                href={`/Service/${store.id}`}
                className="rounded-full px-5 py-1.5 text-sm font-medium text-[#c4b5fd] transition hover:bg-white/10"
              >
                Services
              </Link>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
            <h2 className="font-semibold">All Products</h2>

            <div>
              <div className="flex gap-1 rounded-lg border border-white/15 p-0.5">
                <Link href={href("")} className={viewClass(!list)} aria-label="Grid view">
                  <LayoutGrid size={16} />
                </Link>
                <Link href={href("list")} className={viewClass(list)} aria-label="List view">
                  <List size={16} />
                </Link>
              </div>
            </div>
          </div>

          <section className="mt-5">
            {products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/20 px-6 py-16 text-center text-neutral-300">
                {search
                  ? `No products match "${search}".`
                  : "This store hasn't added any products yet."}
              </div>
            ) : (
              <div className={list ? "flex flex-col gap-4" : "grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4"}>
                {products.map((product) => (
                  <div
                    key={product.id}
                    className={`flex overflow-hidden rounded-xl border border-white/10 bg-[#26235c] transition hover:border-[#f59e0b]/50 ${list ? "items-center" : "flex-col"}`}
                  >
                    <Link
                      href={`/store/${store.id}/product/${product.id}`}
                      className={`flex min-w-0 flex-1 ${list ? "" : "flex-col"}`}
                    >
                      <div
                        className={`flex shrink-0 items-center justify-center bg-white/10 bg-cover bg-center text-sm text-gray-400 ${list ? "h-28 w-28" : "h-40"}`}
                        style={product.image ? { backgroundImage: `url("${product.image}")` } : undefined}
                      >
                        {!product.image && "No image"}
                      </div>

                      <div className="min-w-0 flex-1 p-3">
                        {product.category && (
                          <p className="text-[11px] text-neutral-400">{product.category}</p>
                        )}
                        <h3 className="mt-1 line-clamp-2 text-sm font-semibold">{product.name}</h3>
                        <p className="mt-1 font-bold text-[#f59e0b]">
                          ₦{product.price.toLocaleString()}
                        </p>
                      </div>
                    </Link>

                    <div className={`p-3 pt-0 ${list ? "w-48 shrink-0 pt-3" : ""}`}>
                      <AddToCartButton
                        productId={product.id}
                        name={product.name}
                        price={product.price}
                        image={product.image}
                        stock={product.stock}
                        storeName={store.name}
                        options={product.options}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <p className="mt-6 text-xs text-neutral-400">
            Showing {products.length} {products.length === 1 ? "product" : "products"}
          </p>
        </div>
      </main>
    </>
  );
}

export default function StoreDetailPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <p className="mt-12 text-center text-neutral-400">Loading store...</p>
      }
    >
      <StoreDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}