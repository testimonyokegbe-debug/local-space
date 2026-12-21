"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export type SellerType = "store" | "service" | null;

export type StoreInfo = {
  id: number;
  name: string;
  seller_type: SellerType;
  business_mode: "single" | "duo" | null;
  logo_url: string | null;
};

export function useCurrentBusiness() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [businesses, setBusinesses] = useState<StoreInfo[]>([]);

  // type from the URL (?type=store), updates even when only ?type changes
  const t = searchParams.get("type");
  const urlType: SellerType = t === "store" || t === "service" ? t : null;

  const reload = useCallback(() => {
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.businesses) setBusinesses(data.businesses);
      })
      .catch(() => {});
  }, []);

  // load on mount and on every page/type change, so it's fresh after saving
  useEffect(() => {
    reload();
  }, [pathname, urlType, reload]);

  // which side the seller is on right now
  const pathType: SellerType =
    pathname.startsWith("/seller/services") ||
    pathname.startsWith("/seller/catalogue")
      ? "service"
      : pathname.startsWith("/seller/products")
      ? "store"
      : null;

  const type: SellerType =
    urlType ?? pathType ?? businesses[0]?.seller_type ?? null;

  const isService = type === "service";

  // a duo business covers both sides, so use it when there's no exact match
  const duoBusiness = businesses.find((b) => b.business_mode === "duo") ?? null;
  const current =
    businesses.find((b) => b.seller_type === type) ?? duoBusiness;
  const isDuo = current?.business_mode === "duo";

  const otherType: "store" | "service" = isService ? "store" : "service";
  const otherBusiness = businesses.find((b) => b.seller_type === otherType);

    // Business profile (Store owner / Service provider): always what the seller
  // picked when registering, no matter which section they're viewing
  const typeLabel =
    current?.seller_type === "service"
      ? "Service provider"
      : current?.seller_type === "store"
      ? "Store owner"
      : "Seller";

  // Business type (Single / Duo), only once the business is saved
  const modeLabel = current
    ? current.business_mode === "duo"
      ? "Duo business"
      : "Single business"
    : null;

  return {
    businesses,
    setBusinesses,
    current,
    type,
    isService,
    isDuo,
    otherType,
    otherBusiness,
    typeLabel,
    modeLabel,
    reload,
  };
}