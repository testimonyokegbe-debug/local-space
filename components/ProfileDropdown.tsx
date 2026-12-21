"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ProfileDropdown() {
  const supabase = createClient();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      setEmail(u.email ?? "");
      setName(u.user_metadata?.full_name ?? u.email?.split("@")[0] ?? "User");
    });
  }, []);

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

  const initial = (name || "U").charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[#d4a63a]"
        aria-label="Account menu"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d4a63a] font-semibold text-[#1e1b4b]">
          {initial}
        </span>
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
          <p className="px-2 text-xs text-[#d4a63a]/70">Currently in</p>

          <div className="flex items-center gap-3 rounded-xl p-2">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d4a63a] text-lg font-semibold text-[#1e1b4b]">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#d4a63a]">{name}</p>
              <p className="text-xs text-white/60">Customer</p>
              <p className="truncate text-xs text-white/60">{email}</p>
            </div>
          </div>

          <Link
            href="/seller/business"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-2 py-2 font-medium text-[#d4a63a] hover:bg-white/10"
          >
            Be a seller
          </Link>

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