import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin, MessageCircle, Scissors, ShoppingBag } from "lucide-react";
import { pool } from "@/lib/db";
import StorePageNavbar from "@/components/StorePageNavbar";
import ShareButton from "@/components/ShareButton";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; sort?: string }>;
};

// the cheapest price of one service (sub services included)
function lowestPrice(s: any): number {
  const variants: any[] = Array.isArray(s.variants) ? s.variants : [];
  const prices = (variants.length > 0 ? variants : [s])
    .map((v) => Number(v.price || s.price))
    .filter((n) => Number.isFinite(n));
  return prices.length > 0 ? Math.min(...prices) : 0;
}

async function BusinessDetail({ params, searchParams }: Props) {
  const { id } = await params;
  const { q = "", sort = "" } = await searchParams;
  const search = q.trim();

  let business: any;

  try {
    const { rows } = await pool.query(
      `SELECT *
       FROM stores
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

  const isDuo = business.business_mode === "duo";

  const { rows: all } = await pool.query(
    `SELECT id, name, price, image, availability, variants, location, phone
     FROM services
     WHERE store_id = $1 AND status = 'live'
     ORDER BY created_at DESC`,
    [business.id]
  );

  let productCount: number | null = null;

  if (isDuo) {
    try {
      const { rows } = await pool.query(
        "SELECT COUNT(*) FROM products WHERE store_id = $1 AND status = 'live'",
        [business.id]
      );
      productCount = Number(rows[0].count);
    } catch (err) {
      console.error(err);
    }
  }

  const high = sort === "high";
  const services = all
    .filter((s) => s.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) =>
      high ? lowestPrice(b) - lowestPrice(a) : lowestPrice(a) - lowestPrice(b)
    );

  const location = all.find((s) => s.location)?.location;
  // business information number first, a service number as backup
  let phone = String(
    business.phone ||
      business.phone_number ||
      all.find((s) => s.phone)?.phone ||
      ""
  ).replace(/\D/g, "");

  // 0902... -> 234902... (WhatsApp needs the country code)
  if (phone.startsWith("0")) phone = `234${phone.slice(1)}`;

  const sortHref = `/Service/${business.id}?${new URLSearchParams({
    ...(search && { q: search }),
    sort: high ? "low" : "high",
  })}`;

  const button =
    "flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/10";

  return (
    <>
      <StorePageNavbar
        type="service"
        logoUrl={business.logo_url}
        storeName={business.name}
      />

      <main className="min-h-screen px-6 py-8 text-white">
        <div className="mx-auto max-w-6xl">
          <Link href="/Service" className="text-sm text-[#f59e0b] hover:underline">
            ← All services
          </Link>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold">{business.name}</h1>
                {isDuo && (
                  <span className="rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-3 py-0.5 text-xs font-medium text-[#f59e0b]">
                    Duo • Store & Services
                  </span>
                )}
              </div>

              {business.description && (
                <p className="mt-2 text-sm text-neutral-300">{business.description}</p>
              )}

              {location && (
                <p className="mt-1 flex items-center gap-1 text-sm text-neutral-300">
                  <MapPin size={14} />
                  {location}
                </p>
              )}

              <p className="mt-2 text-sm text-neutral-400">
                {all.length} {all.length === 1 ? "Service" : "Services"}
                {productCount !== null &&
                  ` • ${productCount} ${productCount === 1 ? "Product" : "Products"}`}
              </p>
            </div>

            <div className="flex gap-2">
              {phone && (
                <a
                  href={`https://wa.me/${phone}`}
                  target="_blank"
                  rel="noreferrer"
                  className={button}
                >
                  <MessageCircle size={15} />
                  Message Business
                </a>
              )}
              <ShareButton className={button} />
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-6 flex gap-6 border-b border-white/10 text-sm">
            <span className="flex items-center gap-2 border-b-2 border-[#f59e0b] pb-2 font-semibold text-[#f59e0b]">
              <Scissors size={15} />
              Services ({all.length})
            </span>

            {isDuo && (
              <Link
                href={`/store/${business.id}`}
                className="flex items-center gap-2 pb-2 text-neutral-300 hover:text-white"
              >
                <ShoppingBag size={15} />
                Products{productCount !== null && ` (${productCount})`}
              </Link>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Our Services</h2>
              <p className="text-xs text-neutral-400">
                {services.length} {services.length === 1 ? "service" : "services"} available
              </p>
            </div>

            <Link href={sortHref} scroll={false} className={button}>
              Price: {high ? "High to Low" : "Low to High"} ⇅
            </Link>
          </div>

          {services.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-white/20 px-6 py-16 text-center text-neutral-300">
              {search
                ? `No services match "${search}".`
                : "This business hasn't added any services yet."}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {services.map((service) => (
                <div
                  key={service.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#24215c]"
                >
                  <div
                    className="flex h-32 items-center justify-center bg-white/10 bg-cover bg-center text-sm text-gray-400"
                    style={
                      service.image
                        ? { backgroundImage: `url(${service.image})` }
                        : undefined
                    }
                  >
                    {!service.image && "No image"}
                  </div>

                  <div className="flex flex-1 flex-col p-3">
                    <h3 className="text-sm font-semibold">{service.name}</h3>

                    {service.availability && (
                      <p className="mt-1 flex items-start gap-1 text-[11px] text-neutral-400">
                        <Clock size={11} className="mt-0.5 shrink-0" />
                        {service.availability}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                      <p className="font-bold text-[#f59e0b]">
                        {service.variants?.length > 0 && (
                          <span className="text-xs font-normal">From </span>
                        )}
                        ₦{lowestPrice(service).toLocaleString()}
                      </p>
                      <Link
                        href={`/Service/${business.id}/service/${service.id}`}
                        className="rounded-md bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-[#1e1b4b] hover:bg-amber-400"
                      >
                        Book Now
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

export default function ServiceBusinessPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={<p className="mt-12 text-center text-neutral-400">Loading...</p>}
    >
      <BusinessDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}