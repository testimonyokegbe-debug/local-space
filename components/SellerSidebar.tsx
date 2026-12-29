"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useCurrentBusiness } from "@/hooks/useCurrentBusiness";

// The Products/Services tabs read this to know which store is active
const STORE_KEY = "localspace_store_id";

const pathFor = (t: "store" | "service") =>
  t === "service" ? "/seller/services" : "/seller/products";

export default function SellerSidebar() {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const { current, isService, isDuo, otherBusiness, setBusinesses } =
    useCurrentBusiness();
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(false); // phone drawer

  // close the drawer when the page changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // the navbar's menu button toggles the drawer; Esc closes it
  useEffect(() => {
    const toggle = () => setOpen((o) => !o);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("toggle-seller-sidebar", toggle);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("toggle-seller-sidebar", toggle);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // tell the navbar so its icon switches between menu and X
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("seller-sidebar-state", { detail: open })
    );
  }, [open]);

  // the page the seller is on (used for dashboard and catalogue links)
  const side = isService ? "service" : "store";

  // fixed order: what the seller registered as always comes first
  const primaryType: "store" | "service" =
    current?.seller_type === "service"
      ? "service"
      : current?.seller_type === "store"
      ? "store"
      : side;
  const secondaryType: "store" | "service" =
    primaryType === "service" ? "store" : "service";

  // Business information is always there; the rest only once the business exists
  const links = [
    {
      href: `/seller/business?type=${primaryType}`,
      label: "Business information",
      match: "/seller/business",
      show: true,
    },
    {
      href: `/seller/dashboard?type=${side}`,
      label: "Seller's dashboard",
      match: "/seller/dashboard",
      show: !!current,
    },
    {
      href: `/seller/bookings?type=${side}`,
      label: "Bookings & Orders",
      match: "/seller/bookings",
      show: !!current,
    },
    {
      href: pathFor(primaryType),
      label: `Go to ${primaryType}`,
      match: pathFor(primaryType),
      show: !!current,
    },
    {
      href: `/seller/catalogue?type=${side}`,
      label: "Catalogue",
      match: "/seller/catalogue",
      show: !!current,
    },
    {
      href: pathFor(secondaryType),
      label: `Go to ${secondaryType}`,
      match: pathFor(secondaryType),
      // Duo: the same business opens the other side freely
      // Single: nothing (unless an old separate business exists)
      show: !!current && (isDuo || !!otherBusiness),
    },
  ];

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  // Deletes the business space the seller is currently on
  const deleteBusiness = async () => {
    if (!current || deleting) return;

    const ok = window.confirm(
      `Delete "${current.name}"? This removes your business space${
        isDuo
          ? " and all its products and services"
          : current.seller_type === "store"
          ? " and all its products"
          : ""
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

      setBusinesses((prev) => prev.filter((b) => b.id !== current.id));

      router.push(
        otherBusiness && !isDuo ? pathFor(secondaryType) : "/customer"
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

  const base =
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition";
  const active = "bg-[#d4a63a]/15 text-[#d4a63a]";
  const inactive = "text-white/70 hover:bg-white/5 hover:text-white";

  return (
    <>
      {/* dark backdrop behind the drawer (phones only) */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 top-[65px] z-40 bg-black/60 md:hidden"
        />
      )}

      <aside
        className={`fixed bottom-0 left-0 top-[65px] z-50 flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#1a1740] p-3 transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        } md:sticky md:bottom-auto md:z-auto md:h-[calc(100vh-65px)] md:w-60 md:translate-x-0`}
      >
        <nav className="flex flex-col gap-1">
          {links
            .filter((link) => link.show)
            .map((link) => {
              const isActive = pathname.startsWith(link.match);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => {
                    setOpen(false);
                    // keep the right business selected for the Products/Services pages
                    const target = isDuo ? current : otherBusiness;
                    if (link.match === pathFor(secondaryType) && target) {
                      try {
                        localStorage.setItem(STORE_KEY, String(target.id));
                      } catch {}
                    }
                  }}
                  className={`${base} ${isActive ? active : inactive}`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isActive ? "bg-[#d4a63a]" : "bg-white/30"
                    }`}
                  />
                  {link.label}
                </Link>
              );
            })}
        </nav>

        {/* bottom section */}
        <div className="mt-auto flex flex-col gap-1 border-t border-white/10 pt-3">
          {current && (
            <button
              type="button"
              onClick={deleteBusiness}
              disabled={deleting}
              className={`${base} text-red-300 hover:bg-red-500/10 disabled:opacity-60`}
            >
              {deleting ? "Deleting..." : "Delete business space"}
            </button>
          )}

          <button type="button" onClick={logout} className={`${base} ${inactive}`}>
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}