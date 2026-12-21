"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ProductsTab from "../../../../components/seller/ProductsTab";
import type { Product } from "../../../../components/seller/types";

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
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // ask the server for THIS account's own store
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return null;

                const list = data?.businesses ?? [];
        const store =
          list.find((b: { seller_type: string }) => b.seller_type === "store") ??
          list.find(
            (b: { business_mode: string | null }) => b.business_mode === "duo"
          );
        if (!store) return null;

        setStoreId(Number(store.id));

        return fetch(`/api/products?storeId=${Number(store.id)}`).then((res) =>
          res.json()
        );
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

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 text-white">
      <h1 className="mb-6 text-3xl font-bold text-[#d4a63a]">My Products</h1>

      {loading ? (
        <p className="py-20 text-center text-sm text-gray-300">Loading...</p>
      ) : storeId === null ? (
        <div className="rounded-2xl border border-dashed border-white/20 px-6 py-20 text-center">
          <p className="text-lg font-semibold">You don&apos;t have a store yet</p>
          <p className="mt-1 text-sm text-gray-300">
            Register your store to start adding products.
          </p>

          <Link
            href="/seller/business?type=store"
            className="mt-6 inline-block rounded-full bg-[#d4a63a] px-6 py-2.5 text-sm font-semibold text-[#1e1b4b] transition hover:brightness-95"
          >
            Register your store
          </Link>
        </div>
      ) : (
        <ProductsTab
          products={products}
          setProducts={setProducts}
          storeId={storeId}
        />
      )}
    </div>
  );
}