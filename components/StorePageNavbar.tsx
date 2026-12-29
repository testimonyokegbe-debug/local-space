"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Briefcase, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { assets } from "@/lib/assets";
import { getCart } from "@/lib/cart";

type Props = {
  logoUrl?: string | null;
  storeName: string;
  showSearch?: boolean;
  type?: "store" | "service";
};

function NavbarContent({
  logoUrl,
  storeName,
  showSearch = true,
  type = "store",
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQ);
  const [cartCount, setCartCount] = useState(0);

  // keep the box in sync with the URL
  useEffect(() => {
    setQuery(urlQ);
  }, [urlQ]);

  // the number on the cart icon
  useEffect(() => {
    const read = () =>
      setCartCount(getCart().reduce((sum, i) => sum + i.quantity, 0));

    read();
    window.addEventListener("cart-changed", read); // this tab
    window.addEventListener("storage", read); // other tabs

    return () => {
      window.removeEventListener("cart-changed", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  const isService = type === "service";

  // always points at this business page, e.g. /store/16 or /Service/18
  const baseHref = pathname.split("/").slice(0, 3).join("/");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `${baseHref}?q=${encodeURIComponent(q)}` : baseHref);
  };

  const clear = () => {
    setQuery("");
    if (urlQ) router.push(baseHref);
  };

  return (
    <nav className="mx-auto mt-4 flex w-[92%] max-w-6xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-500 bg-[#1e1b4b] px-4 py-3 md:flex-nowrap md:gap-4 md:rounded-full md:px-6">
      {/* Business logo (or an icon if there is no logo) */}
      <Link
        href={baseHref}
        aria-label={storeName}
        className="order-1 shrink-0"
      >
        {logoUrl ? (
          <Image
            src={logoUrl}
            alt={storeName}
            width={40}
            height={40}
            className="h-10 w-10 rounded-lg object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white">
            {isService ? (
              <Briefcase size={20} className="text-[#1e1b4b]" />
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#1e1b4b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M3 9l1-5h16l1 5" />
                <path d="M4 9v11h16V9" />
                <path d="M9 20v-6h6v6" />
              </svg>
            )}
          </div>
        )}
      </Link>

      {/* Search: own row on phones, in the middle on desktop */}
      {showSearch && (
        <div className="order-3 w-full md:order-2 md:w-auto md:max-w-md md:flex-1">
          <form
            onSubmit={handleSearch}
            className="flex w-full items-center rounded-full bg-white px-4 py-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isService ? "Search this business..." : "Search this store..."
              }
              autoComplete="off"
              className="w-full bg-transparent text-sm text-indigo-950 outline-none"
            />

            {query && (
              <button
                type="button"
                onClick={clear}
                aria-label="Clear search"
                className="mr-2 text-neutral-500 hover:text-neutral-900"
              >
                <X size={18} />
              </button>
            )}

            <button type="submit" aria-label="Search">
              <Image src={assets.search} alt="Search" width={20} height={20} />
            </button>
          </form>
        </div>
      )}

      {/* Right side: cart for stores, Home for services */}
      <div className="order-2 shrink-0 md:order-3">
        {isService ? (
          <Link
            href="/customer"
            className="text-amber-500 hover:text-amber-400"
          >
            Home
          </Link>
        ) : (
          <Link
            href="/store/cart"
            aria-label={`Cart, ${cartCount} items`}
            className="relative inline-block"
          >
            <Image src={assets.cart} alt="Cart" width={26} height={26} />
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        )}
      </div>
    </nav>
  );
}

export default function StorePageNavbar(props: Props) {
  return (
    <Suspense
      fallback={
        <nav className="mx-auto mt-4 h-[62px] w-[92%] max-w-6xl rounded-full border border-amber-500 bg-[#1e1b4b]" />
      }
    >
      <NavbarContent {...props} />
    </Suspense>
  );
}