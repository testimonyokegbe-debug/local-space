"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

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
  const [businesses, setBusinesses] = useState<StoreInfo[]>([]);
  const [urlType, setUrlType] = useState<SellerType>(null);

  // type from the URL (?type=store), re-read whenever the page changes
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    setUrlType(t === "store" || t === "service" ? t : null);
  }, [pathname]);

  const reload = useCallback(() => {
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.businesses) setBusinesses(data.businesses);
      })
      .catch(() => {});
  }, []);

  // load on mount and on every page change, so it's fresh after saving
  useEffect(() => {
    reload();
  }, [pathname, reload]);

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
  const current = businesses.find((b) => b.seller_type === type) ?? null;

  const otherType: "store" | "service" = isService ? "store" : "service";
  const otherBusiness = businesses.find((b) => b.seller_type === otherType);

  // Business profile (Store owner / Service provider)
  const typeLabel = isService
    ? "Service provider"
    : type === "store"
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
    otherType,
    otherBusiness,
    typeLabel,
    modeLabel,
    reload,
  };
}