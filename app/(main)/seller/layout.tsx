import { Suspense } from "react";
import SellerNavbarSwitch from "@/components/SellerNavbarSwitch";
import SellerSidebar from "@/components/SellerSidebar";

export default function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <SellerNavbarSwitch />
      </Suspense>
      <div className="flex">
        <Suspense fallback={null}>
          <SellerSidebar />
        </Suspense>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </>
  );
}