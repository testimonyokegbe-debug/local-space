"use client";

import { Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock } from "lucide-react";
import type {
  Product,
  Service,
  ServiceVariant,
} from "@/components/seller/types";

type SellerType = "store" | "service";

const money = (value: string | number) =>
  `₦${Number(value).toLocaleString()}`;

/* ---------------- tabs (duo only) ---------------- */

function Tabs({ active, primary }: { active: SellerType; primary: SellerType }) {
  const secondary: SellerType = primary === "service" ? "store" : "service";

  const tab = (t: SellerType) => {
    const isActive = active === t;
    return (
      <Link
        key={t}
        href={`/seller/catalogue?type=${t}`}
        className={`rounded-full px-5 py-2 text-sm font-medium transition ${
          isActive
            ? "bg-[#d4a63a] text-[#1e1b4b]"
            : "border border-white/20 text-gray-300 hover:bg-white/10"
        }`}
      >
        {t === "store" ? "Products" : "Services"}
      </Link>
    );
  };

  return (
    <div className="mb-8 flex gap-3">
      {tab(primary)}
      {tab(secondary)}
    </div>
  );
}

/* ---------------- services ---------------- */

type CatalogueService = Service & { status?: "draft" | "live" };

const effectivePrice = (v: ServiceVariant, servicePrice: string) =>
  v.price !== "" ? Number(v.price) : Number(servicePrice);

// "From ₦5,500" when there are sub services, otherwise the normal price
const servicePriceLabel = (s: { price: string; variants: ServiceVariant[] }) => {
  if (s.variants?.length > 0) {
    const min = Math.min(...s.variants.map((v) => effectivePrice(v, s.price)));
    return `From ${money(min)}`;
  }
  return money(s.price);
};

// "₦6,000–9,000" for ranges, otherwise "₦5,500"
const subServicePrice = (v: ServiceVariant, servicePrice: string) => {
  const from = effectivePrice(v, servicePrice);
  return v.priceTo
    ? `${money(from)}–${Number(v.priceTo).toLocaleString()}`
    : money(from);
};

function ServicesCatalogue({ tabs }: { tabs?: ReactNode }) {
  const [services, setServices] = useState<CatalogueService[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/services")
      .then((res) => res.json())
      .then((list: CatalogueService[]) => {
        if (Array.isArray(list)) setServices(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const drafts = services.filter((s) => s.status === "draft").length;

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this service?")) return;

    const res = await fetch(`/api/services/${id}`, { method: "DELETE" }).catch(
      () => null
    );

    if (!res?.ok) {
      window.alert("Could not delete the service.");
      return;
    }

    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-[#d4a63a]">Catalogue</h1>

        {!loading && services.length > 0 && (
          <p className="mt-1 text-sm text-gray-300">
            {services.length - drafts} live
            {drafts > 0 && ` · ${drafts} ${drafts === 1 ? "draft" : "drafts"}`}
          </p>
        )}
      </div>

      {tabs}

      {loading ? (
        <p className="py-20 text-center text-sm text-gray-300">Loading...</p>
      ) : services.length === 0 ? (
        <Empty href="/seller/services" button="Add a service" />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const isDraft = service.status === "draft";

            return (
              <div
                key={service.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white/5 ${
                  isDraft
                    ? "border-dashed border-amber-400/60"
                    : "border-white/10"
                }`}
              >
                <div
                  className="relative flex h-44 items-center justify-center bg-white/5 bg-cover bg-center text-sm text-gray-400"
                  style={
                    service.image
                      ? { backgroundImage: `url(${service.image})` }
                      : undefined
                  }
                >
                  {!service.image && "No image"}
                  <span
                    className={`absolute left-2 top-2 rounded-full px-3 py-0.5 text-xs font-semibold text-gray-900 ${
                      isDraft ? "bg-amber-400" : "bg-green-400"
                    }`}
                  >
                    {isDraft ? "Draft" : "Live"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{service.name}</h3>

                    <p className="shrink-0 font-bold text-[#c4b5fd]">
                      {servicePriceLabel(service)}
                    </p>
                  </div>

                  <span className="mt-2 flex items-center gap-1.5 self-start rounded-full bg-[#c4b5fd]/20 px-3 py-0.5 text-xs text-[#c4b5fd]">
                    <Clock size={12} />
                    {service.availability}
                  </span>

                  {service.variants?.length > 0 && (
                    <ul className="mt-4 space-y-3">
                      {service.variants.map((v) => (
                        <li key={v.id} className="flex gap-3">
                          {v.image && (
                            <div
                              role="img"
                              aria-label={v.name}
                              className="h-12 w-12 shrink-0 rounded-lg bg-cover bg-center"
                              style={{ backgroundImage: `url(${v.image})` }}
                            />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex justify-between gap-3 text-sm text-gray-200">
                              <span>{v.name}</span>
                              <span className="shrink-0 text-[#c4b5fd]">
                                {subServicePrice(v, service.price)}
                              </span>
                            </div>

                            {v.description && (
                              <p className="mt-0.5 text-xs text-gray-400">
                                {v.description}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto flex gap-2 pt-4">
                    <Link
                      href={`/seller/services?edit=${service.id}`}
                      className="flex-1 rounded-full bg-[#c4b5fd] py-1.5 text-center text-sm font-medium text-gray-900 hover:brightness-95"
                    >
                      {isDraft ? "Continue" : "Edit"}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(service.id)}
                      className="flex-1 rounded-full border border-red-400/40 py-1.5 text-sm font-medium text-red-300 hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------------- products ---------------- */

type ApiVariant = {
  id: string;
  name: string;
  price: string;
  quantity: string;
  image: string | null;
};

type ApiProduct = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string | null;
  details?: string;
  description?: string;
  variants?: ApiVariant[];
  status: "draft" | "live";
};

type CatalogueProduct = Product & { status: "draft" | "live" };

const stockBadge = (quantity: number) => {
  if (quantity === 0) {
    return { label: "Out of stock", className: "bg-red-400/20 text-red-300" };
  }

  if (quantity <= 5) {
    return { label: "Low stock", className: "bg-amber-400/20 text-amber-300" };
  }

  return { label: "In stock", className: "bg-green-400/20 text-green-300" };
};

function ProductsCatalogue({ tabs }: { tabs?: ReactNode }) {
  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [hasStore, setHasStore] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // ask the server for THIS account's own store (never trust browser storage)
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return null;

        // a store business, or a duo business (duo has both sections)
        const list = data?.businesses ?? [];
        const store =
          list.find((b: { seller_type: string }) => b.seller_type === "store") ??
          list.find(
            (b: { business_mode: string | null }) => b.business_mode === "duo"
          );

        if (!store) {
          setHasStore(false);
          return null;
        }

        return fetch(
          `/api/products?storeId=${Number(store.id)}&includeDrafts=1`
        ).then((res) => res.json());
      })
      .then((list: ApiProduct[] | null) => {
        if (cancelled || !Array.isArray(list)) return;

        setProducts(
          list.map((p) => ({
            id: p.id,
            name: p.name,
            price: String(p.price),
            quantity: String(p.quantity),
            image: p.image,
            details: p.details ?? "",
            description: p.description ?? "",
            variants: p.variants ?? [],
            status: p.status,
          }))
        );
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const live = products.filter((p) => p.status === "live");
  const drafts = products.length - live.length;
  const needsAttention = live.filter((p) => Number(p.quantity) <= 5).length;

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this product?")) return;

    const res = await fetch(`/api/products/${id}`, { method: "DELETE" }).catch(
      () => null
    );

    if (!res?.ok) {
      window.alert("Could not delete the product.");
      return;
    }

    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-[#d4a63a]">Catalogue</h1>

        {!loading && products.length > 0 && (
          <p className="mt-1 text-sm text-gray-300">
            {live.length} live
            {drafts > 0 && ` · ${drafts} ${drafts === 1 ? "draft" : "drafts"}`}
            {needsAttention > 0 && ` · ${needsAttention} low or out of stock`}
          </p>
        )}
      </div>

      {tabs}

      {loading ? (
        <p className="py-20 text-center text-sm text-gray-300">Loading...</p>
      ) : !hasStore || products.length === 0 ? (
        <Empty href="/seller/products" button="Add a product" />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => {
            const quantity = Number(product.quantity);
            const badge = stockBadge(quantity);
            const isDraft = product.status === "draft";

            return (
              <div
                key={product.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white/5 ${
                  isDraft
                    ? "border-dashed border-amber-400/60"
                    : "border-white/10"
                }`}
              >
                <div
                  className="relative flex h-48 items-center justify-center bg-white/5 bg-cover bg-center text-sm text-gray-400"
                  style={
                    product.image
                      ? { backgroundImage: `url(${product.image})` }
                      : undefined
                  }
                >
                  {!product.image && "No image"}
                  <span
                    className={`absolute left-2 top-2 rounded-full px-3 py-0.5 text-xs font-semibold text-gray-900 ${
                      isDraft ? "bg-amber-400" : "bg-green-400"
                    }`}
                  >
                    {isDraft ? "Draft" : "Live"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h3 className="font-semibold">{product.name}</h3>

                  <p className="mt-1 text-lg font-bold text-[#c4b5fd]">
                    {money(product.price)}
                  </p>

                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>

                    <span className="text-gray-300">{quantity} available</span>
                  </div>

                  {(product.variants?.length ?? 0) > 0 && (
                    <ul className="mt-4 space-y-2 border-t border-white/10 pt-3">
                      {product.variants?.map((v) => (
                        <li
                          key={v.id}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 truncate text-gray-200">
                            {v.name}
                          </span>

                          <span className="shrink-0 text-xs text-gray-300">
                            <span className="text-[#c4b5fd]">
                              {money(
                                v.price.trim() === "" ? product.price : v.price
                              )}
                            </span>
                            {" · "}
                            {v.quantity} left
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto flex gap-2 pt-4">
                    <Link
                      href={`/seller/products?edit=${product.id}`}
                      className="flex-1 rounded-full bg-[#c4b5fd] py-1.5 text-center text-sm font-medium text-gray-900 hover:brightness-95"
                    >
                      {isDraft ? "Continue" : "Edit"}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(product.id)}
                      className="flex-1 rounded-full border border-red-400/40 py-1.5 text-sm font-medium text-red-300 hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------------- shared ---------------- */

function Empty({ href, button }: { href: string; button: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/20 px-6 py-20 text-center">
      <p className="text-lg font-semibold">Nothing in your catalogue yet</p>
      <p className="mt-1 text-sm text-gray-300">
        Anything you add will show up here.
      </p>

      <Link
        href={href}
        className="mt-6 inline-block rounded-full bg-[#d4a63a] px-6 py-2.5 text-sm font-semibold text-[#1e1b4b] transition hover:brightness-95"
      >
        {button}
      </Link>
    </div>
  );
}

function CatalogueInner() {
  const searchParams = useSearchParams();
  const param = searchParams.get("type");
  const urlType: SellerType | null =
    param === "store" || param === "service" ? param : null;

  const [registered, setRegistered] = useState<SellerType>("service");
  const [isDuo, setIsDuo] = useState(false);
  const [ready, setReady] = useState(false);

  // find out what the seller registered as, and if they're duo
  useEffect(() => {
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list: { seller_type: string; business_mode: string | null }[] =
          data?.businesses ?? [];

        setRegistered(list[0]?.seller_type === "store" ? "store" : "service");
        setIsDuo(list.some((b) => b.business_mode === "duo"));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-12 text-white">
        <p className="py-20 text-center text-sm text-gray-300">Loading...</p>
      </div>
    );
  }

  const type: SellerType = urlType ?? registered;
  const tabs = isDuo ? <Tabs active={type} primary={registered} /> : undefined;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 text-white">
      {type === "store" ? (
        <ProductsCatalogue tabs={tabs} />
      ) : (
        <ServicesCatalogue tabs={tabs} />
      )}
    </div>
  );
}

export default function CataloguePage() {
  return (
    <Suspense fallback={null}>
      <CatalogueInner />
    </Suspense>
  );
}