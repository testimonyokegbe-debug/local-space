"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AtSign,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Phone,
} from "lucide-react";
import { onlineFees } from "@/lib/fee";

export type ViewServiceVariant = {
  id: string;
  name: string;
  price: number | null; // null means "use the service's price"
  priceTo?: number | null; // no longer used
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

const ZONES = [
  ["city", "Within city"],
  ["nationwide", "Nationwide (outside the city)"],
] as const;

type Seller = {
  phone: string;
  location: string;
  social: string;
  transport?: Record<string, number>;
  unit?: string;
  variants?: { id: string; unit?: string }[];
};

// one appointment in the booking
type Line = {
  variantId: string | null;
  name: string;
  quantity: number;
  date: string;
  slot: string;
  amount: number;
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

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const card = "rounded-xl border border-white/10 bg-[#1a1745] p-4";
const field =
  "w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#f59e0b]";

export default function ServiceView({ service }: { service: ViewService }) {
  const [today, setToday] = useState<Date | null>(null);
  const [weekStart, setWeekStart] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(null);
  const [method, setMethod] = useState<"provider" | "home">("provider");
  const [address, setAddress] = useState("");
  const [details, setDetails] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notify, setNotify] = useState("WhatsApp & Phone");
  const [notice, setNotice] = useState("");
  const [zone, setZone] = useState("");
  const [qty, setQty] = useState("1");
  const [seller, setSeller] = useState<Seller | null>(null);
  const [items, setItems] = useState<Line[]>([]);
  const [booked, setBooked] = useState<
    { date: string; start: number; end: number; mine: string | null }[]
  >([]);

  // times already taken
  useEffect(() => {
    fetch(`/api/bookings?serviceId=${service.id}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setBooked(data))
      .catch(() => {});
  }, [service.id]);

  // message after returning from Paystack
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("booking");
    if (result === "paid") setNotice("Booking confirmed. Your receipt has been emailed.");
    else if (result === "taken") setNotice("Paid, but that time was just taken. The provider will contact you.");
    else if (result) setNotice("Payment not confirmed. If you were debited, don't pay again.");
  }, []);

  // dates are built in the browser so the server and browser never disagree
  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  }, []);

  // the seller's phone, location and social handle
  useEffect(() => {
    fetch(`/api/services/${service.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setSeller(data))
      .catch(() => {});
  }, [service.id]);

  const hasVariants = service.variants.length > 0;
  const selected = service.variants.find((v) => v.id === selectedId) ?? null;
  const basePrice = service.price ?? 0;
  const image = selected?.image ?? service.image;

  // "" means a normal fixed price, otherwise the price is per unit
  const unit = selected
    ? seller?.variants?.find((v) => v.id === selected.id)?.unit ?? ""
    : hasVariants
    ? ""
    : seller?.unit ?? "";

  const priceText =
    hasVariants && !selected
      ? `From ${money(Math.min(...service.variants.map((v) => v.price ?? basePrice)))}`
      : `${money(selected?.price ?? basePrice)}${unit ? ` per ${unit}` : ""}`;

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

  // the seller's days and hours in words, e.g. "Mon – Fri" and "9:00 AM – 5:00 PM"
  const picked = [1, 2, 3, 4, 5, 6, 0]
    .map((n, order) => ({ order, key: DAY_KEYS[n] }))
    .filter((d) => openDays.has(d.key));
  const label = (key: string) => key[0].toUpperCase() + key.slice(1);
  const inARow =
    picked.length > 2 &&
    picked[picked.length - 1].order - picked[0].order === picked.length - 1;
  const daysText =
    picked.length === 0 || picked.length === 7
      ? "Every day"
      : inARow
      ? `${label(picked[0].key)} – ${label(picked[picked.length - 1].key)}`
      : picked.map((d) => label(d.key)).join(", ");

  const to12 = (t: string) => {
    const min = toMinutes(t);
    const h = Math.floor(min / 60);
    return `${h % 12 || 12}:${String(min % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  const hoursText = hoursSet
    ? `${to12(service.timeFrom!)} – ${to12(service.timeTo!)}`
    : "Hours not set yet";

  const price = selected?.price ?? basePrice;
  const quantity = unit ? Number(qty) : 1;
  // only kg and custom units can be a fraction, like 2.5 kg
  const wholeOnly = ["hour", "day", "item", "person", "trip"].includes(unit);
  const quantityOk =
    quantity > 0 && Number.isFinite(quantity) && (!wholeOnly || Number.isInteger(quantity));

  // transport fare only counts for home service
  const fares = seller?.transport ?? {};
  const zones = ZONES.filter(([key]) => fares[key] !== undefined);
  const isHome = method === "home" && zones.length > 0;
  const fare = isHome && zone ? fares[zone] : undefined;
  const needsZone = isHome && fare === undefined;
  const needsPick = hasVariants && !selected;

  // every time the customer has tapped, across all dates
  const lines = items;
  const amount = lines.reduce((n, l) => n + l.amount, 0);
  // transport is charged once for each day
  const trips = new Set(lines.map((l) => l.date)).size || 1;
  const transport = (fare ?? 0) * trips;
  const total = amount + transport;
  const charge = total > 0 ? onlineFees(amount, transport).charge : 0;

  const nothingPicked = !items.length;
  const totalText = nothingPicked ? priceText : money(charge);
  const buttonText = !seller
    ? "Loading..."
    : nothingPicked
    ? "Pick a date and time"
    : needsZone
    ? "Select your area"
    : `Pay ${money(charge)}`;

  const locationText =
    isHome
      ? address.trim() || "Home service (add your address)"
      : `At provider location${seller?.location ? ` (${seller.location})` : ""}`;

  let whatsapp = (seller?.phone ?? "").replace(/\D/g, "");
  if (whatsapp.startsWith("0")) whatsapp = `234${whatsapp.slice(1)}`;

  // is this time picked for the sub service now on screen?
  const isPicked = (time: string) =>
    !!date && items.some((l) => l.date === ymd(date) && l.slot === time && l.variantId === selectedId);

  // booked by someone else, or by you for this same sub service
  const isTaken = (time: string) => {
    if (!date) return false;
    const day = ymd(date);
    const start = toMinutes(time.slice(0, 5));
    const end = start + (unit === "hour" && quantityOk ? quantity * 60 : 60);
    const current = selected ? `${service.name} (${selected.name})` : service.name;
    return booked.some(
      (b) => b.date === day && start < b.end && end > b.start && (!b.mine || b.mine === current)
    );
  };

  // tap a time to add it, tap again to remove it
  const toggleSlot = (time: string) => {
    if (!date) return;
    const day = ymd(date);
    if (isPicked(time)) {
      setItems(items.filter((l) => !(l.date === day && l.slot === time && l.variantId === selectedId)));
      return setNotice("");
    }
    if (needsPick) return setNotice("Tap a sub service first, then the time.");
    if (!seller) return setNotice("Still loading. Try again.");
    if (!quantityOk) return setNotice("Enter a valid quantity.");
    if (
      unit === "hour" &&
      service.timeTo &&
      toMinutes(time.slice(0, 5)) + quantity * 60 > toMinutes(service.timeTo)
    )
      return setNotice("That goes past closing time.");
    setItems([
      ...items,
      {
        variantId: selectedId,
        name: selected?.name ?? service.name,
        quantity,
        date: day,
        slot: time,
        amount: Math.round(price * quantity),
      },
    ]);
    setNotice("");
  };

  const proceed = async () => {
    if (!lines.length) return setNotice("Pick a sub service, date and time.");
    if (isHome && !address.trim()) return setNotice("Enter your address.");
    if (needsZone) return setNotice("Select your area.");
    if (!details.trim()) return setNotice("Add your custom details.");
    if (!name.trim()) return setNotice("Enter your full name.");
    if (phone.replace(/\D/g, "").length < 7) return setNotice("Enter a valid phone number.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setNotice("Enter a valid email address.");

    setNotice("Please wait...");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.id,
          items: lines,
          home: isHome,
          zone,
          address,
          details,
          name,
          phone,
          email,
        }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else setNotice(data.error);
    } catch {
      setNotice("Server error. Check the terminal.");
    }
  };

  const methodCard = (value: "provider" | "home") =>
    `cursor-pointer rounded-lg border p-3 text-sm ${
      method === value ? "border-[#f59e0b] bg-[#f59e0b]/10" : "border-white/15"
    }`;

  return (
    <div
      className="grid items-start gap-4 lg:grid-cols-[1fr_19rem]"
      onChange={() => setNotice("")}
    >
      <div className="flex min-w-0 flex-col gap-4">
        {/* Picture and sub services (smaller) */}
        <section className={`${card} flex flex-col gap-4 sm:flex-row`}>
          <div
            className="flex h-40 w-full shrink-0 items-center justify-center rounded-lg bg-white/5 bg-cover bg-center text-sm text-gray-400 sm:w-56"
            style={image ? { backgroundImage: `url(${image})` } : undefined}
          >
            {!image && "No image"}
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-semibold">{service.name}</p>
            <p className="text-sm font-bold text-[#f59e0b]">{priceText}</p>

            <div className="mt-2 space-y-1 text-xs text-neutral-300">
              <p className="flex items-center gap-1.5">
                <CalendarDays size={12} className="shrink-0 text-[#f59e0b]" />
                {daysText}
              </p>
              <p className="flex items-center gap-1.5">
                <Clock size={12} className="shrink-0 text-[#f59e0b]" />
                {hoursText}
              </p>
            </div>

            {hasVariants && (
              <>
                <p className="mb-2 mt-3 text-xs font-semibold uppercase text-gray-400">
                  Sub services
                  {selected && (
                    <span className="ml-2 normal-case text-[#f59e0b]">· {selected.name}</span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {service.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(v.id === selectedId ? null : v.id);
                        setQty("1");
                        setNotice("");
                      }}
                      title={v.name}
                      aria-label={v.name}
                      aria-pressed={v.id === selectedId}
                      className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border-2 bg-white/5 bg-cover bg-center p-1 text-[10px] leading-tight ${
                        v.id === selectedId ? "border-[#f59e0b]" : "border-white/15"
                      }`}
                      style={v.image ? { backgroundImage: `url(${v.image})` } : undefined}
                    >
                      {!v.image && v.name}
                    </button>
                  ))}
                </div>
                {selected?.description && (
                  <p className="mt-2 text-xs text-neutral-300">{selected.description}</p>
                )}
              </>
            )}
          </div>
        </section>

        {unit && (
          <section className={card}>
            <label className="mb-1 block font-semibold capitalize">Number of {unit}</label>
            <p className="mb-2 text-xs text-neutral-400">{priceText}</p>
            <input
              type="number"
              min="1"
              step={wholeOnly ? 1 : "any"}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className={field}
            />
          </section>
        )}

        {/* 1. Date and time */}
        <section className={card}>
          <h2 className="font-semibold">1. Appointment date & time</h2>
          <p className="text-xs text-neutral-400">
            Tap as many times and dates as you want. Tap a time again to remove it.
          </p>
          <p className="my-3 rounded-lg border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3 py-2 text-xs text-amber-200">
            This provider is available {daysText === "Every day" ? "every day" : daysText}
            {hoursSet && `, from ${hoursText}`}.
          </p>

          {today && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWeekStart((w) => Math.max(0, w - 7))}
                className="rounded-full p-1 hover:bg-white/10"
                aria-label="Earlier dates"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="grid flex-1 grid-cols-7 gap-1.5">
                {Array.from({ length: 7 }, (_, i) => {
                  const d = addDays(today, weekStart + i);
                  const open = isOpen(d);
                  const isSel = !!date && sameDay(d, date);

                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!open}
                      onClick={() => {
                        setDate(d);
                        setNotice("");
                      }}
                      className={`flex flex-col items-center rounded-lg border py-1.5 text-xs ${
                        isSel
                          ? "border-[#f59e0b] bg-[#f59e0b] text-[#1e1b4b]"
                          : open
                          ? "border-white/20 hover:border-[#f59e0b]"
                          : "cursor-not-allowed border-white/10 text-white/25"
                      }`}
                    >
                      <span className="uppercase">
                        {d.toLocaleDateString("en-GB", { weekday: "short" })}
                      </span>
                      <span className="text-sm font-semibold">{d.getDate()}</span>
                      {items.some((l) => l.date === ymd(d)) && (
                        <span className="text-[10px]">
                          {items.filter((l) => l.date === ymd(d)).length} picked
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setWeekStart((w) => Math.min(21, w + 7))}
                className="rounded-full p-1 hover:bg-white/10"
                aria-label="Later dates"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {!hoursSet || !date || slots.length === 0 ? (
              <p className="text-xs text-neutral-400">
                {!hoursSet
                  ? "This provider hasn't set working hours yet."
                  : !date
                  ? "Pick a date to see time slots."
                  : "No time slots left on this day."}
              </p>
            ) : (
              slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSlot(s)}
                  disabled={isTaken(s)}
                  aria-pressed={isPicked(s)}
                  className={`rounded-full border px-3 py-1 text-xs disabled:cursor-not-allowed disabled:border-white/10 disabled:text-white/25 disabled:line-through ${
                    isPicked(s)
                      ? "border-[#f59e0b] bg-[#f59e0b] font-semibold text-[#1e1b4b]"
                      : "border-white/20 hover:border-[#f59e0b]"
                  }`}
                >
                  {s}
                </button>
              ))
            )}
          </div>
        </section>

        {/* 2. Location */}
        <section className={card}>
          <h2 className="mb-3 font-semibold">2. Service location & method</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={methodCard("provider")}>
              <span className="flex items-center gap-2 font-medium">
                <input
                  type="radio"
                  name="method"
                  checked={method === "provider"}
                  onChange={() => setMethod("provider")}
                  className="accent-[#f59e0b]"
                />
                At provider location
              </span>
              <span className="mt-2 flex items-start gap-1 text-xs text-neutral-300">
                <MapPin size={12} className="mt-0.5 shrink-0" />
                {seller?.location || "The provider will share the address."}
              </span>
            </label>

            {zones.length > 0 && (
              <label className={methodCard("home")}>
                <span className="flex items-center gap-2 font-medium">
                  <input
                    type="radio"
                    name="method"
                    checked={method === "home"}
                    onChange={() => setMethod("home")}
                    className="accent-[#f59e0b]"
                  />
                  Home service / call-out
                </span>
                <input
                  value={address}
                  onFocus={() => setMethod("home")}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter your address"
                  className={`${field} mt-2`}
                />
                <select
                  value={zone}
                  onFocus={() => setMethod("home")}
                  onChange={(e) => setZone(e.target.value)}
                  className={`${field} mt-2 [&>option]:text-black`}
                >
                  <option value="">Select your area</option>
                  {zones.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label} (+{money(fares[key])})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>

        {/* 3. Details */}
        <section className={card}>
          <h2 className="font-semibold">
            3. Custom details <span className="text-xs text-red-300">* Required</span>
          </h2>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={2}
            placeholder="Your requirements or notes for the provider"
            className={`${field} mt-3`}
          />
        </section>

        {/* 4. Customer contact */}
        <section className={card}>
          <h2 className="mb-3 font-semibold">4. Contact information</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name *" className={field} />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Phone / WhatsApp *" className={field} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email address *" className={field} />
            <select value={notify} onChange={(e) => setNotify(e.target.value)} className={`${field} [&>option]:text-black`}>
              <option>WhatsApp & Phone</option>
              <option>Email</option>
            </select>
          </div>
        </section>

        {/* Seller contact */}
        <section className={card}>
          <h2 className="font-semibold">Contact the seller for more details</h2>
          {seller ? (
            <div className="mt-3 flex flex-col gap-2 text-sm">
              {seller.phone && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 hover:text-[#f59e0b]"
                >
                  <Phone size={14} />
                  {seller.phone} (WhatsApp)
                </a>
              )}
              <p className="flex items-center gap-2">
                <AtSign size={14} />
                {seller.social || "No social media handle added yet"}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-neutral-400">Loading contact...</p>
          )}
        </section>
      </div>

      {/* Summary */}
      <aside className="rounded-xl border border-white/10 bg-[#1a1745] p-4 text-sm lg:sticky lg:top-6">
        <h2 className="text-base font-semibold">Booking summary</h2>

        <dl className="mt-3 space-y-3 border-t border-white/10 pt-3">
          <div>
            <dt className="text-xs text-neutral-400">Service</dt>
            <dd>
              {service.name}
              {!items.length && selected && ` · ${selected.name}`}
            </dd>
          </div>

          {items.length > 0 ? (
            <div>
              <dt className="text-xs text-neutral-400">Appointments ({items.length})</dt>
              {items.map((l, i) => (
                <dd key={i} className="mt-2 flex justify-between gap-2">
                  <span>
                    {l.name} × {l.quantity}
                    <br />
                    <span className="text-xs text-neutral-400">
                      {l.date}, {l.slot} • {money(l.amount)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="text-xs text-red-300"
                    onClick={() => setItems(items.filter((_, n) => n !== i))}
                  >
                    Remove
                  </button>
                </dd>
              ))}
            </div>
          ) : (
            <div>
              <dt className="text-xs text-neutral-400">Date and time</dt>
              <dd>Not selected yet</dd>
            </div>
          )}

          <div>
            <dt className="text-xs text-neutral-400">Service location</dt>
            <dd className="break-words">{locationText}</dd>
          </div>
          {details.trim() && (
            <div>
              <dt className="text-xs text-neutral-400">Custom details</dt>
              <dd className="whitespace-pre-line break-words">{details.trim()}</dd>
            </div>
          )}
          {(name || phone) && (
            <div>
              <dt className="text-xs text-neutral-400">Contact</dt>
              <dd>
                {name} {phone && `(${phone})`}
              </dd>
            </div>
          )}
        </dl>

        {fare !== undefined && (
          <p className="mt-3 flex justify-between text-neutral-300">
            <span>Transport fare{trips > 1 ? ` (${trips} days)` : ""}</span>
            <span>{money(transport)}</span>
          </p>
        )}

        {!nothingPicked && charge > total && (
          <p className="mt-2 flex justify-between text-neutral-300">
            <span>Service fee</span>
            <span>{money(charge - total)}</span>
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <span className="font-semibold">Total amount</span>
          <span className="text-right text-lg font-bold text-[#f59e0b]">{totalText}</span>
        </div>

        <button
          type="button"
          onClick={proceed}
          className="mt-4 w-full rounded-lg bg-[#f59e0b] py-2.5 font-semibold text-[#1e1b4b] hover:bg-amber-400"
        >
          {buttonText}
        </button>

        {notice && <p className="mt-3 text-amber-300">{notice}</p>}
      </aside>
    </div>
  );
}