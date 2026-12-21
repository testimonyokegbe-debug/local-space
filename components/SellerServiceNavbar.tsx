"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

type Business = {
  name: string;
  seller_type: "store" | "service" | null;
  logo_url: string | null;
};

export default function SellerServiceNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [list, setList] = useState<Business[] | null>(null);

  // load the seller's businesses once
  useEffect(() => {
    fetch("/api/stores/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setList(data?.businesses ?? []))
      .catch(() => setList([]));
  }, []);

  // which side are we on?
  const param = searchParams.get("type");
  let type: "store" | "service" = "service";

  if (pathname.startsWith("/seller/products")) {
    type = "store";
  } else if (pathname.startsWith("/seller/catalogue")) {
    if (param === "store" || param === "service") {
      type = param;
    } else {
      // no ?type: same fallback as the catalogue page (first business)
      type = list?.[0]?.seller_type === "store" ? "store" : "service";
    }
  }

  const business = list?.find((b) => b.seller_type === type) ?? null;
  const initial = (business?.name || "S").charAt(0).toUpperCase();

  return (
    <header className="bg-[#c4b5fd]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div
          role="img"
          aria-label={business?.name || "Business logo"}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#d4a63a] bg-cover bg-center font-semibold text-[#1e1b4b]"
          style={
            business?.logo_url
              ? { backgroundImage: `url(${business.logo_url})` }
              : undefined
          }
        >
          {!business?.logo_url && initial}
        </div>

        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center gap-2 rounded-full bg-[#d4a63a] px-5 py-2 text-sm font-semibold text-[#1e1b4b] transition hover:brightness-95"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </div>
    </header>
  );
}