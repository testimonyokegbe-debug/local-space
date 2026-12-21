"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// The Products/Services tabs read this to know which store is active
const STORE_KEY = "localspace_store_id";

type SellerType = "store" | "service" | null;

type StoreInfo = {
  id: number;
  name: string;
  seller_type: SellerType;
  business_mode: "single" | "duo" | null;
  logo_url: string | null;
};

export default function SellerProfileDropdown() {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [businesses, setBusinesses] = useState<StoreInfo[]>([]);
  const [urlType, setUrlType] = useState<SellerType>(null);
  const [deleting, setDeleting] = useState(false);

  // type from the URL (?type=store), re-read whenever the page changes
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    setUrlType(t === "store" || t === "service" ? t : null);
  }, [pathname]);

  const loadBusinesses = () => {
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.businesses) setBusinesses(data.businesses);
      })
      .catch(() => {});
  };

  // load on mount, and again every time the menu opens so it's fresh after saving
  useEffect(() => {
    loadBusinesses();
  }, []);

  useEffect(() => {
    if (open) loadBusinesses();
  }, [open]);

  // close when clicking outside
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  // Deletes the business space the seller is currently on
  const deleteBusiness = async () => {
    if (!current || deleting) return;

    const ok = window.confirm(
      `Delete "${current.name}"? This removes your ${current.seller_type} business space${
        current.seller_type === "store" ? " and all its products" : ""
      }. This cannot be undone.`
    );

    if (!ok) return;

    setDeleting(true);

    try {
      const res = await fetch(`/api/stores/${current.id}`, { method: "DELETE" });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not delete the business space.");
      }

      try {
        if (localStorage.getItem(STORE_KEY) === String(current.id)) {
          localStorage.removeItem(STORE_KEY);
        }
      } catch {}

      setOpen(false);
      setBusinesses((prev) => prev.filter((b) => b.id !== current.id));

      // go to the other business if there is one, otherwise back to the main page
      router.push(
        otherBusiness
          ? otherType === "service"
            ? "/seller/services"
            : "/seller/products"
          : "/customer"
      );
      router.refresh();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not delete the business space."
      );
    } finally {
      setDeleting(false);
    }
  };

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

  const otherType = isService ? "store" : "service";
  const otherBusiness = businesses.find((b) => b.seller_type === otherType);

  // Business profile (Store owner / Service provider)
  const typeLabel = isService
    ? "Service provider"
    : type === "store"
    ? "Store owner"
    : "Seller";

  // Business type (Single / Duo), only shown once the business is saved
  const modeLabel = current
    ? current.business_mode === "duo"
      ? "Duo business"
      : "Single business"
    : null;

  // If the other business already exists, jump to its page.
  // If not, go to the form that creates it.
  const switchHref = otherBusiness
    ? otherType === "service"
      ? "/seller/services"
      : "/seller/products"
    : `/seller/business?type=${otherType}`;

  const switchLabel = `Add a ${otherType}`;

  const initial = (current?.name || "S").charAt(0).toUpperCase();

  const linkClass =
    "block rounded-lg px-2 py-2 font-medium text-[#d4a63a] hover:bg-white/10";

  const avatar = (size: string, text: string) => (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-[#d4a63a] bg-cover bg-center font-semibold text-[#1e1b4b] ${text}`}
      style={
        current?.logo_url
          ? { backgroundImage: `url(${current.logo_url})` }
          : undefined
      }
    >
      {!current?.logo_url && initial}
    </span>
  );

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[#1e1b4b]"
        aria-label="Seller menu"
      >
        {avatar("h-9 w-9", "")}
        <svg
          className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path d="M5.5 7.5 10 12l4.5-4.5-1-1L10 10 6.5 6.5z" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#d4a63a]/60 bg-[#1e1b4b] p-3 text-sm text-white shadow-xl">
          <div className="flex items-center gap-3 rounded-xl p-2">
            {avatar("h-12 w-12", "text-lg")}
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#d4a63a]">
                {current?.name || "Your business"}
              </p>
              <p className="text-xs text-white/60">{typeLabel}</p>
              {modeLabel && (
                <p className="text-xs text-white/60">{modeLabel}</p>
              )}
            </div>
          </div>

          <div className="my-2 h-px bg-white/10" />

          <Link
            href={`/seller/dashboard?type=${isService ? "service" : "store"}`}
            onClick={() => setOpen(false)}
            className={linkClass}
          >
            Seller&apos;s dashboard
          </Link>

          <Link
            href={isService ? "/seller/services" : "/seller/products"}
            onClick={() => setOpen(false)}
            className={linkClass}
          >
            {isService ? "Go to service" : "Go to store"}
          </Link>

          <Link
            href={`/seller/catalogue?type=${isService ? "service" : "store"}`}
            onClick={() => setOpen(false)}
            className={linkClass}
          >
            Catalogue
          </Link>

          <Link
            href={switchHref}
            onClick={() => {
              if (otherBusiness) {
                try {
                  localStorage.setItem(STORE_KEY, String(otherBusiness.id));
                } catch {}
              }
              setOpen(false);
            }}
            className={linkClass}
          >
            {switchLabel}
          </Link>

          {current && (
            <button
              type="button"
              onClick={deleteBusiness}
              disabled={deleting}
              className="block w-full rounded-lg px-2 py-2 text-left font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Delete business space"}
            </button>
          )}

          <div className="my-2 h-px bg-white/10" />

          <button
            onClick={logout}
            className="block w-full rounded-lg px-2 py-2 text-left text-white/80 hover:bg-white/10"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}