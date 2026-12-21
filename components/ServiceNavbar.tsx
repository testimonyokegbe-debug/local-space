"use client";

import Link from "next/link";
import { Suspense } from "react";
import SearchBar from "@/components/SearchBar";

function NavbarContent() {
  return (
    <nav className="mx-auto mt-4 flex w-[92%] max-w-6xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-500 bg-[#1e1b4b] px-4 py-3 md:flex-nowrap md:gap-4 md:rounded-full md:px-6">
      <Link
        href="/customer"
        className="order-1 text-lg font-bold text-amber-500"
      >
        Local Space
      </Link>

      {/* search: own row on phones, centered on desktop */}
      <div className="order-3 flex basis-full justify-center md:order-2 md:basis-0 md:flex-1">
        <SearchBar
          type="service"
          basePath="/Service"
          placeholder="Search services..."
        />
      </div>

      <div className="order-2 flex items-center gap-4 md:order-3 md:gap-5">
        <Link href="/customer" className="text-amber-500 hover:text-amber-400">
          Home
        </Link>
      </div>
    </nav>
  );
}

export default function ServiceNavbar() {
  return (
    <Suspense
      fallback={
        <nav className="mx-auto mt-4 flex h-[62px] w-[92%] max-w-6xl items-center rounded-full border border-amber-500 bg-[#1e1b4b] px-6">
          <span className="text-lg font-bold text-amber-500">Local Space</span>
        </nav>
      }
    >
      <NavbarContent />
    </Suspense>
  );
}