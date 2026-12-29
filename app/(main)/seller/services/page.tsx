"use client";

import { Suspense } from "react";
import ServicesTab from "../../../../components/seller/ServicesTab";

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-12 text-white">
      <Suspense fallback={null}>
        <ServicesTab />
      </Suspense>
    </div>
  );
}