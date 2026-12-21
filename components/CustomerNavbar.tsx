"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import ProfileDropdown from "@/components/ProfileDropdown";

const links = [
  { label: "Home", href: "/customer" },
  { label: "Get started", href: "/customer/#get-started" },
  { label: "Market", href: "/customer#market" },
  { label: "Testimonials", href: "/customer/#testimonials" },
  { label: "Contact", href: "/customer/#contact" },
];

export default function CustomerNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // close the menu when the page changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // close the menu with Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-3 z-50 px-4">
      <div className="relative mx-auto max-w-[1100px]">
        <nav className="flex items-center justify-between rounded-full border border-[#d4a63a] bg-[#1e1b4b]/85 py-2.5 pl-6 pr-16 shadow-[0_0_0_1px_rgba(212,166,58,0.15),0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-md xl:pr-6">
          <Link href="/customer/main" className="text-lg font-bold text-[#d4a63a]">
            Local Space
          </Link>

          {/* desktop links */}
          <ul className="hidden gap-7 md:flex">
            {links.map((l) => {
              const active =
                l.href === "/customer"
                  ? pathname === "/customer"
                  : pathname.startsWith(l.href);
              return (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className={`relative px-0.5 py-1.5 text-[#d4a63a] transition-colors hover:text-white after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:origin-left after:bg-[#d4a63a] after:transition-transform after:duration-300 hover:after:scale-x-100 ${
                      active ? "after:scale-x-100" : "after:scale-x-0"
                    }`}
                  >
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* mobile hamburger */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#d4a63a] hover:bg-white/10 md:hidden"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>

          {/* spacer so links stay centered */}
          <span className="hidden w-[110px] md:block" />
        </nav>

        {/* mobile dropdown panel */}
        {open && (
          <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-3xl border border-[#d4a63a]/60 bg-[#1e1b4b]/95 p-2 shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md md:hidden">
            <ul className="flex flex-col">
              {links.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-2xl px-4 py-3 text-base font-medium text-[#d4a63a] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="absolute right-2 top-1/2 -translate-y-1/2 xl:-right-16">
          <ProfileDropdown />
        </div>
      </div>
    </header>
  );
}