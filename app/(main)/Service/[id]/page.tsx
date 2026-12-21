import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pool } from "@/lib/db";
import StorePageNavbar from "@/components/StorePageNavbar";

type Variant = {
  id?: string;
  name: string;
  price?: string;
  priceTo?: string;
};

type BusinessRow = {
  id: number;
  name: string;
  description: string | null;
  logo_url: string | null;
  business_mode: string | null;
};

type ServiceRow = {
  id: string;
  name: string;
  price: string | null;
  image: string | null;
  availability: string | null;
  variants: Variant[] | null;
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
};

const money = (value: number) => `₦${value.toLocaleString()}`;

// "From ₦5,500" when there are sub services, otherwise the normal price
function priceLabel(price: string | null, variants: Variant[]) {
  if (variants.length > 0) {
    const prices = variants.map((v) =>
      v.price ? Number(v.price) : Number(price)
    );
    return `From ${money(Math.min(...prices))}`;
  }

  return price == null ? "" : money(Number(price));
}

async function BusinessDetail({ params, searchParams }: Props) {
  const { id } = await params;
  const { q } = await searchParams;
  const search = (q ?? "").trim();

  let business: BusinessRow | undefined;

  try {
    // a service business, or a duo business (duo has both sections)
    const { rows } = await pool.query(
      `SELECT id, name, description, logo_url, business_mode
       FROM stores
       WHERE id = $1
         AND is_created = true
         AND (seller_type = 'service' OR business_mode = 'duo')`,
      [id]
    );
    business = rows[0];
  } catch {
    // a bad id format lands here and shows the 404 page
    business = undefined;
  }

  if (!business) notFound();

  const isDuo = business.business_mode === "duo";

  // escape % and _ so they're searched as normal characters
  const term = `%${search.replace(/[\\%_]/g, "\\$&")}%`;

  let services: ServiceRow[] = [];

  try {
    const { rows } = await pool.query(
      `SELECT id, name, price, image, availability, variants
       FROM services
       WHERE store_id = $1
         AND ($2 = '' OR name ILIKE $3)
       ORDER BY created_at DESC`,
      [business.id, search, term]
    );
    services = rows;
  } catch {
    services = [];
  }

  return (
    <>
      <StorePageNavbar
        type="service"
        logoUrl={business.logo_url}
        storeName={business.name}
      />

      <main className="min-h-screen px-6 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          {/* Back to all service businesses */}
          <Link
            href="/Service"
            className="inline-block rounded-full bg-[#f59e0b] px-5 py-2 text-sm font-semibold text-[#1e1b4b] transition hover:bg-amber-400"
          >
            Service
          </Link>

          {/* Business name (and Duo badge) + description */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold md:text-5xl">{business.name}</h1>

            {isDuo && (
              <span className="rounded-full border border-[#c4b5fd]/50 px-3 py-1 text-sm font-medium text-[#c4b5fd]">
                Duo
              </span>
            )}
          </div>

          {business.description && (
            <p className="mt-3 text-neutral-300">{business.description}</p>
          )}

          {/* Duo only: switch between this business's services and products */}
          {isDuo && (
            <div className="mt-6 inline-flex gap-1 rounded-full border border-[#c4b5fd]/40 p-1">
              <span className="rounded-full bg-[#f59e0b] px-5 py-1.5 text-sm font-semibold text-[#1e1b4b]">
                Services
              </span>
              <Link
                href={`/store/${business.id}`}
                className="rounded-full px-5 py-1.5 text-sm font-medium text-[#c4b5fd] transition hover:bg-white/10"
              >
                Products
              </Link>
            </div>
          )}

          {/* Services */}
          <section className="mt-10">
            {services.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/20 px-6 py-16 text-center text-neutral-300">
                {search
                  ? `No services match "${search}".`
                  : "This business hasn't added any services yet."}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
                {services.map((service) => {
                  const variants = service.variants ?? [];

                  return (
                    <Link
                      key={service.id}
                      href={`/Service/${business.id}/service/${service.id}`}
                      className="flex flex-col overflow-hidden rounded-2xl bg-[#2e2a7a] transition hover:ring-2 hover:ring-[#f59e0b]/50"
                    >
                      <div
                        className="flex h-32 items-center justify-center bg-white/10 bg-cover bg-center text-sm text-gray-400 sm:h-44"
                        style={
                          service.image
                            ? { backgroundImage: `url(${service.image})` }
                            : undefined
                        }
                      >
                        {!service.image && "No image"}
                      </div>

                      <div className="flex flex-1 flex-col p-3 sm:p-4">
                        {/* name above price on phones, side by side on bigger screens */}
                        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                          <h3 className="text-sm font-semibold sm:text-base">
                            {service.name}
                          </h3>
                          <p className="shrink-0 text-sm font-bold text-[#c4b5fd] sm:text-base">
                            {priceLabel(service.price, variants)}
                          </p>
                        </div>

                        {service.availability && (
                          <p className="mt-1 text-[11px] leading-snug text-neutral-300 sm:text-xs">
                            {service.availability}
                          </p>
                        )}

                        {variants.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                            {variants.map((v, i) => (
                              <li
                                key={v.id ?? i}
                                className="flex flex-col gap-0 text-xs sm:flex-row sm:justify-between sm:gap-3 sm:text-sm"
                              >
                                <span className="min-w-0 truncate text-gray-200">
                                  {v.name}
                                </span>
                                <span className="shrink-0 text-[#c4b5fd]">
                                  {money(
                                    v.price
                                      ? Number(v.price)
                                      : Number(service.price)
                                  )}
                                  {v.priceTo
                                    ? `–${Number(v.priceTo).toLocaleString()}`
                                    : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

export default function ServiceBusinessPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <p className="mt-12 text-center text-neutral-400">Loading...</p>
      }
    >
      <BusinessDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}