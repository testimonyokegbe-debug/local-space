"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { assets } from "@/lib/assets";

type Business = { id: number; name: string; category: string | null };
type Item = { id: number; name: string; business_name: string };

export default function SearchBar({
  type,
  basePath,
  placeholder,
}: {
  type: "store" | "service";
  basePath: string;
  placeholder: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // load suggestions while typing (waits 250ms after the last keystroke)
  useEffect(() => {
    const q = query.trim();
    if (!open || !q) {
      setBusinesses([]);
      setItems([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?type=${type}&q=${encodeURIComponent(q)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setBusinesses(data.businesses ?? []);
          setItems(data.items ?? []);
        }
      } catch {
        // dropdown just won't show suggestions
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open, type]);

  // close the dropdown when clicking outside or pressing Escape
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const search = (value: string) => {
    const q = value.trim();
    setQuery(value);
    setOpen(false);
    router.push(q ? `${basePath}?q=${encodeURIComponent(q)}` : basePath);
  };

  const clear = () => {
    setQuery("");
    setBusinesses([]);
    setItems([]);
    inputRef.current?.focus();
    if (searchParams.get("q")) router.push(basePath);
  };

  return (
    <div ref={wrapRef} className="relative flex-1 md:max-w-md">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search(query);
        }}
        className="flex items-center rounded-full bg-white px-4 py-2"
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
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

      {open && query.trim() && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl bg-white py-2 shadow-lg">
          <button
            type="button"
            onClick={() => search(query)}
            className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-indigo-950 hover:bg-neutral-100"
          >
            <Image src={assets.search} alt="" width={16} height={16} />
            <span className="truncate">
              Search for &quot;{query.trim()}&quot;
            </span>
          </button>

          {items.map((i) => (
            <button
              key={`i-${i.id}`}
              type="button"
              onClick={() => search(i.name)}
              className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm text-indigo-950 hover:bg-neutral-100"
            >
              <span className="truncate font-medium">{i.name}</span>
              <span className="shrink-0 text-xs text-neutral-500">
                {i.business_name}
              </span>
            </button>
          ))}

          {businesses.map((b) => (
            <button
              key={`b-${b.id}`}
              type="button"
              onClick={() => search(b.name)}
              className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm text-indigo-950 hover:bg-neutral-100"
            >
              <span className="truncate font-medium">{b.name}</span>
              {b.category && (
                <span className="shrink-0 text-xs text-neutral-500">
                  {b.category}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}