"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";

export type ViewServiceVariant = {
  id: string;
  name: string;
  price: number | null; // null means "use the service's price"
  priceTo: number | null;
  description: string;
  image: string | null;
};

export type ViewService = {
  id: string;
  name: string;
  price: number | null;
  image: string | null;
  days: string[];
  timeFrom: string | null;
  timeTo: string | null;
  variants: ViewServiceVariant[];
};

const money = (n: number) => `₦${n.toLocaleString()}`;

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

const fmtTime = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export default function ServiceView({ service }: { service: ViewService }) {
  const [today, setToday] = useState<Date | null>(null);
  const [weekStart, setWeekStart] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notice, setNotice] = useState("");

  // dates are built in the browser so the server and browser never disagree
  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  }, []);

  const hasVariants = service.variants.length > 0;
  const selected = service.variants.find((v) => v.id === selectedId) ?? null;
  const basePrice = service.price ?? 0;

  const image = selected?.image ?? service.image;

  // price shown in the summary
  const fromPrice = selected ? selected.price ?? basePrice : basePrice;
  const priceText = selected
    ? selected.priceTo
      ? `${money(fromPrice)}–${selected.priceTo.toLocaleString()}`
      : money(fromPrice)
    : hasVariants
    ? `From ${money(
        Math.min(...service.variants.map((v) => v.price ?? basePrice))
      )}`
    : money(basePrice);

  // open days (empty list means every day)
  const openDays = useMemo(
    () => new Set(service.days.map((d) => d.trim().slice(0, 3).toLowerCase())),
    [service.days]
  );
  const isOpen = (d: Date) => openDays.size === 0 || openDays.has(DAY_KEYS[d.getDay()]);

  // hourly slots between the seller's opening and closing time
  const slots = useMemo(() => {
    if (!service.timeFrom || !service.timeTo || !date) return [];

    const start = toMinutes(service.timeFrom);
    const end = toMinutes(service.timeTo);
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const isToday = sameDay(date, now);

    const list: string[] = [];
    for (let t = start; t + 60 <= end; t += 60) {
      if (isToday && t <= nowMin) continue;
      list.push(`${fmtTime(t)} – ${fmtTime(t + 60)}`);
    }
    return list;
  }, [service.timeFrom, service.timeTo, date]);

  const hoursSet = !!service.timeFrom && !!service.timeTo;

  const pickVariant = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
    setNotice("");
  };

  const proceed = () => {
    if (hasVariants && !selected) return setNotice("Select a sub service first.");
    if (!date) return setNotice("Select a date.");
    if (!slot) return setNotice("Select a time slot.");
    if (phone.replace(/\D/g, "").length < 7)
      return setNotice("Enter a valid mobile number.");
    setNotice("Booking and payment are coming soon.");
  };

  const card = "rounded-2xl border border-white/10 bg-[#1a1745]";
  const field =
    "w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#f59e0b]";

  const dateLabel = date
    ? date.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
      {/* LEFT: image, sub services, date, time, contact */}
      <div className={`${card} flex flex-col gap-6 p-5`}>
        <div>
          <div
            className="flex h-64 w-full items-center justify-center rounded-xl bg-white/5 bg-cover bg-center text-sm text-gray-400"
            style={image ? { backgroundImage: `url(${image})` } : undefined}
          >
            {!image && "No image"}
          </div>

          {hasVariants && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                Sub services
                {selected && (
                  <span className="ml-2 normal-case tracking-normal text-[#f59e0b]">
                    · {selected.name}
                  </span>
                )}
              </p>

              <div className="flex flex-wrap gap-2">
                {service.variants.map((v) => {
                  const isSelected = v.id === selectedId;

                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => pickVariant(v.id)}
                      title={v.name}
                      aria-label={v.name}
                      aria-pressed={isSelected}
                      className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border-2 bg-white/5 bg-cover bg-center p-1 text-center text-[10px] leading-tight text-gray-200 transition ${
                        isSelected
                          ? "border-[#f59e0b]"
                          : "border-white/15 hover:border-[#f59e0b]/60"
                      }`}
                      style={
                        v.image ? { backgroundImage: `url(${v.image})` } : undefined
                      }
                    >
                      {!v.image && v.name}
                    </button>
                  );
                })}
              </div>

              {selected?.description && (
                <p className="mt-3 text-sm text-neutral-300">
                  {selected.description}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Select a date */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <CalendarDays size={18} className="text-[#f59e0b]" />
            Select a date
          </h2>

          {today && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekStart((w) => Math.max(0, w - 7))}
                className="rounded-full p-1.5 text-gray-300 transition hover:bg-white/10"
                aria-label="Earlier dates"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="grid flex-1 grid-cols-7 gap-2">
                {Array.from({ length: 7 }, (_, i) => {
                  const d = addDays(today, weekStart + i);
                  const open = isOpen(d);
                  const isSel = !!date && sameDay(d, date);

                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        if (!open) return;
                        setDate(d);
                        setSlot(null);
                        setNotice("");
                      }}
                      aria-disabled={!open}
                      className={`flex flex-col items-center rounded-lg border px-1 py-2 text-xs transition ${
                        isSel
                          ? "border-[#f59e0b] bg-[#f59e0b] text-[#1e1b4b]"
                          : open
                          ? "border-white/20 text-gray-200 hover:border-[#f59e0b]"
                          : "cursor-not-allowed border-white/10 text-white/25"
                      }`}
                    >
                      <span className="uppercase">
                        {d.toLocaleDateString("en-GB", { weekday: "short" })}
                      </span>
                      <span className="text-base font-semibold">{d.getDate()}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setWeekStart((w) => Math.min(21, w + 7))}
                className="rounded-full p-1.5 text-gray-300 transition hover:bg-white/10"
                aria-label="Later dates"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Select a time slot */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <Clock size={18} className="text-[#f59e0b]" />
            Select a time slot
          </h2>

          {!hoursSet ? (
            <p className="text-sm text-neutral-400">
              This provider hasn&apos;t set working hours yet.
            </p>
          ) : !date ? (
            <p className="text-sm text-neutral-400">Pick a date first.</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-neutral-400">
              No time slots left on this day. Try another date.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSlot(s);
                    setNotice("");
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs transition ${
                    slot === s
                      ? "border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#1e1b4b]"
                      : "border-white/20 text-gray-200 hover:border-[#f59e0b]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contact */}
        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1 block text-sm font-semibold">Mobile number</label>
            <input
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setNotice("");
              }}
              inputMode="tel"
              placeholder="+234 812 345 6789"
              className={field}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Service address and special instructions
            </label>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={3}
              placeholder="Where should the provider come, and anything they should know"
              className={field}
            />
          </div>
        </div>
      </div>

      {/* RIGHT: booking summary */}
      <div className={`${card} h-fit self-start p-5 lg:sticky lg:top-6`}>
        <h2 className="text-base font-semibold">Booking summary</h2>

        <div className="mt-4 flex justify-between gap-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium">{service.name}</p>
            {selected && <p className="text-xs text-neutral-400">{selected.name}</p>}
          </div>
          <p className="shrink-0 text-[#c4b5fd]">{priceText}</p>
        </div>

        <div className="mt-4 border-t border-white/10 pt-4 text-sm">
          <p className="text-xs text-neutral-400">Date and time</p>
          <p className="mt-1">
            {dateLabel ? `${dateLabel}${slot ? ` · ${slot}` : ""}` : "Not selected yet"}
          </p>
        </div>

        {address.trim() && (
          <div className="mt-4 text-sm">
            <p className="text-xs text-neutral-400">Address</p>
            <p className="mt-1 whitespace-pre-line">{address.trim()}</p>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
          <span className="text-sm font-semibold">Total</span>
          <span className="text-xl font-bold text-[#f59e0b]">{priceText}</span>
        </div>

        <button
          type="button"
          onClick={proceed}
          className="mt-5 w-full rounded-xl bg-[#f59e0b] px-6 py-3 font-semibold text-[#1e1b4b] shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
        >
          Proceed to book and pay
        </button>

        {notice && <p className="mt-3 text-sm text-amber-300">{notice}</p>}
      </div>
    </div>
  );
}