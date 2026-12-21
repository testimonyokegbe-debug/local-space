"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { assets } from "@/lib/assets";
import { useCurrentBusiness } from "@/hooks/useCurrentBusiness";

export default function Navbar() {
  const { current, typeLabel, modeLabel } = useCurrentBusiness();
  const [menuOpen, setMenuOpen] = useState(false);

  const initial = (current?.name || "S").charAt(0).toUpperCase();

  // the sidebar tells us when it opens or closes, so the icon can switch
  useEffect(() => {
    const onState = (e: Event) =>
      setMenuOpen(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("seller-sidebar-state", onState);
    return () => window.removeEventListener("seller-sidebar-state", onState);
  }, []);

  return (
    <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#1e1b4b]">
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
        {/* Left: menu button (phones only) + Local Space logo */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new Event("toggle-seller-sidebar"))
            }
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#d4a63a] hover:bg-white/10 md:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link href="/">
            <Image
              src={assets.logo}
              alt="Local Space"
              width={40}
              height={40}
              style={{ width: "auto", height: "40px" }}
              className="rounded-md"
            />
          </Link>
        </div>

        {/* Right: business logo + name, then type (shown on phones too) */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-1.5 py-1.5 sm:gap-2 sm:px-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#d4a63a] bg-cover bg-center text-xs font-semibold text-[#1e1b4b]"
              style={
                current?.logo_url
                  ? { backgroundImage: `url(${current.logo_url})` }
                  : undefined
              }
            >
              {!current?.logo_url && initial}
            </span>
            <span className="max-w-[64px] truncate text-xs font-medium text-white sm:max-w-[160px] sm:text-sm">
              {current?.name || "Your business"}
            </span>
          </div>

          <div className="shrink-0 text-right leading-tight">
            <p className="flex items-center justify-end gap-1 text-[11px] font-medium text-white sm:gap-1.5 sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d4a63a] sm:h-2 sm:w-2" />
              {typeLabel}
            </p>
            {modeLabel && (
              <p className="text-[10px] text-white/50 sm:text-[11px]">
                {modeLabel}
              </p>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}