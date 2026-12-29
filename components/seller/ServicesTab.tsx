"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { emptyService } from "./types";
import type { Service, ServiceForm, ServiceVariant } from "./types";
import { inputClass, labelClass, fileClass } from "./ui";
import { validateImage } from "./useImagePreview";
import { uploadImage } from "./uploadImage";

const ZONES = [
  ["city", "Within city"],
  ["nationwide", "Nationwide (outside the city)"],
] as const;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const card = "rounded-xl border border-white/10 bg-white/5 p-5";

// "" = normal fixed price, anything else = price per that unit
type SubService = ServiceVariant & { unit?: string };

const UNITS = ["hour", "day", "item", "kg", "person", "trip"];

function UnitPicker({ value, onChange }: { value: string; onChange: (unit: string) => void }) {
  const custom = value !== "" && !UNITS.includes(value);

  return (
    <div className="mt-2 flex flex-col gap-2">
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value !== ""}
          onChange={(e) => onChange(e.target.checked ? "hour" : "")}
          className="h-4 w-4 accent-[#d4a63a]"
        />
        Charge by quantity
      </label>

      {value !== "" && (
        <>
          <select
            aria-label="Price is per"
            value={custom ? "other" : value}
            onChange={(e) => onChange(e.target.value)}
            className={`${inputClass} [&>option]:text-black`}
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                Per {u}
              </option>
            ))}
            <option value="other">+ Add other</option>
          </select>

          {custom && (
            <input
              value={value === "other" ? "" : value}
              onChange={(e) => onChange(e.target.value || "other")}
              maxLength={20}
              className={inputClass}
              placeholder="Type your unit, e.g. yard"
            />
          )}
        </>
      )}
    </div>
  );
}

export default function ServicesTab() {
  const router = useRouter();
  // /seller/services?edit=5 means we are editing service 5
  const editingId = useSearchParams().get("edit");

  const [uploading, setUploading] = useState(false);
  const [uploadingSub, setUploadingSub] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hasSubs, setHasSubs] = useState(false);
  const [sForm, setSForm] = useState<ServiceForm>({ ...emptyService });
  const [sError, setSError] = useState("");
  const [unit, setUnit] = useState("");
  // home service transport fare for each area (empty = not covered)
  const [transport, setTransport] = useState<Record<string, string>>({});
  // a published service stays locked until you press Edit
  const [locked, setLocked] = useState(Boolean(editingId));

  const busy = uploading || uploadingSub !== null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setSForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleDay = (day: string) => {
    setSForm((prev) => ({
      ...prev,
      days: prev.days.includes(day)
        ? prev.days.filter((d) => d !== day)
        : [...prev.days, day],
    }));
  };

  // ----- sub services -----
  const newSub = (): SubService => ({
    id: crypto.randomUUID(),
    name: "",
    price: "",
    priceTo: "",
    unit: "",
    description: "",
    image: null,
  });

  const toggleHasSubs = (checked: boolean) => {
    setHasSubs(checked);
    setSForm((prev) => ({ ...prev, variants: checked ? [newSub()] : [] }));
  };

  const addSub = () => {
    setSForm((prev) => ({ ...prev, variants: [...prev.variants, newSub()] }));
  };

  const updateSub = (
    id: string,
    field: "name" | "price" | "description" | "unit",
    value: string
  ) => {
    setSForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) =>
        v.id === id ? { ...v, [field]: value } : v
      ),
    }));
  };

  const removeSub = (id: string) => {
    setSForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((v) => v.id !== id),
    }));
  };

  const setSubImage = (id: string, image: string | null) => {
    setSForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) => (v.id === id ? { ...v, image } : v)),
    }));
  };

  const handleSubImage = async (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const error = validateImage(file);

    if (error) {
      setSError(error);
      e.target.value = "";
      return;
    }

    setSError("");
    setUploadingSub(id);

    try {
      const url = await uploadImage(file);
      setSubImage(id, url);
    } catch (err) {
      setSError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploadingSub(null);
      e.target.value = "";
    }
  };

  // ----- main image -----
  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const error = validateImage(file);

    if (error) {
      setSError(error);
      e.target.value = "";
      return;
    }

    setSError("");
    setUploading(true);

    try {
      const url = await uploadImage(file);
      setSForm((prev) => ({ ...prev, image: url }));
    } catch (err) {
      setSError(err instanceof Error ? err.message : "Could not upload image.");
      e.target.value = "";
    } finally {
      setUploading(false);
    }
  };

  // load the service when editing
  useEffect(() => {
    // no id in the URL means a fresh, empty form
    if (!editingId) {
      setSForm({ ...emptyService });
      setTransport({});
      setUnit("");
      setHasSubs(false);
      setSError("");
      setSaving(false);
      setLocked(false);
      return;
    }

    fetch(`/api/services/${editingId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const service: Service & { status?: "draft" | "live" } = await res.json();
        setLocked(service.status !== "draft");

        setSForm({
          name: service.name,
          price: service.price,
          availability: service.availability,
          days: service.days ?? [],
          timeFrom: service.timeFrom ?? "09:00",
          timeTo: service.timeTo ?? "17:00",
          phone: service.phone ?? "",
          location: service.location,
          social: service.social,
          image: service.image,
          variants: (service.variants ?? []).map((v) => ({
            ...v,
            description: v.description ?? "",
            image: v.image ?? null,
          })),
        });
        setHasSubs((service.variants ?? []).length > 0);
        setUnit((service as { unit?: string }).unit ?? "");
        const fares = (service as { transport?: Record<string, number> }).transport ?? {};
        setTransport(
          Object.fromEntries(Object.entries(fares).map(([k, v]) => [k, String(v)]))
        );
      })
      .catch(() => setSError("Could not load this service."));
  }, [editingId]);

  const handleSave = async (status: "draft" | "live") => {
    if (saving || busy) return;

    const name = sForm.name.trim();

    // drop empty sub service rows (only when the checkbox is ticked)
    const variants = hasSubs
      ? sForm.variants
          .filter((v) => v.name.trim() !== "")
          .map((v) => ({
            ...v,
            name: v.name.trim(),
            price: v.price.trim(),
            priceTo: "",
            description: v.description.trim(),
          }))
      : [];

    const price = Number(sForm.price);
    const priceOk =
      sForm.price.trim() !== "" && Number.isFinite(price) && price >= 0;

    // the service price is needed unless every sub service has its own
    const needsMainPrice =
      variants.length === 0 || variants.some((v) => v.price === "");

    if (!name) {
      setSError("Enter the service name.");
      return;
    }

    // a draft only needs a name
    const publishing = status === "live";

    if (publishing && needsMainPrice && !priceOk) {
      setSError(
        variants.length > 0
          ? "Enter the service price, or give every sub service its own price."
          : "Enter a valid price."
      );
      return;
    }

    for (const v of publishing ? variants : []) {
      if (v.price !== "" && (!Number.isFinite(Number(v.price)) || Number(v.price) < 0)) {
        setSError(`Enter a valid price for "${v.name}".`);
        return;
      }

    }

    const units = hasSubs ? variants.map((v) => (v as SubService).unit) : [unit];
    if (publishing && units.includes("other")) {
      setSError("Type your unit, or pick one from the list.");
      return;
    }

    if (publishing && sForm.days.length === 0) {
      setSError("Pick at least one available day.");
      return;
    }

    if (publishing && (!sForm.timeFrom || !sForm.timeTo || sForm.timeFrom >= sForm.timeTo)) {
      setSError("End time must be after start time.");
      return;
    }

    if (publishing && !sForm.phone.trim()) {
      setSError("Enter a contact number.");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(
        editingId ? `/api/services/${editingId}` : "/api/services",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            price: priceOk ? price : null,
            availability: `${sForm.days.join(", ")} · ${sForm.timeFrom}–${sForm.timeTo}`,
            days: sForm.days,
            timeFrom: sForm.timeFrom,
            timeTo: sForm.timeTo,
            phone: sForm.phone.trim(),
            location: sForm.location.trim(),
            social: sForm.social.trim(),
            image: sForm.image,
            variants,
            status,
            transport,
            unit: hasSubs ? "" : unit,
          }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.error || "Could not save service.");

      if (status === "draft") {
        setSaving(false);
        router.push("/seller/catalogue?type=service");
        return;
      }

      // published: stay on this page, locked
      setLocked(true);
      setSaving(false);
      router.replace(`/seller/services?edit=${data.id}`, { scroll: false });
    } catch (err) {
      setSError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  };

  return (
      <div>
        <h2 className="text-xl font-bold">
          {editingId ? "Edit service" : "Add new service"}
        </h2>
        <p className="mt-1 text-sm text-gray-300">
          List your service, sub services, availability and contact details.
        </p>

        <fieldset disabled={locked} className="mt-5 grid items-start gap-4 lg:grid-cols-2 disabled:opacity-70">
          {/* 1. Basic information */}
          <section className={`${card} flex flex-col gap-4`}>
            <h3 className="font-semibold">1. Basic information</h3>

            <div>
              <label className={labelClass}>Service name</label>
              <input
                name="name"
                value={sForm.name}
                onChange={handleChange}
                className={inputClass}
                placeholder="e.g. Lashes"
              />
            </div>

            <div>
              <label className={labelClass}>Service image</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className={fileClass}
                onChange={handleImage}
              />
              <p className="mt-1 text-xs text-gray-400">
                       {uploading ? "Uploading..." : "PNG, JPG or WEBP, up to 512KB."}
              </p>
              {sForm.image && (
                <div
                  role="img"
                  aria-label="Service image preview"
                  className="mt-3 h-24 w-24 rounded-lg bg-cover bg-center"
                  style={{ backgroundImage: `url(${sForm.image})` }}
                />
              )}
            </div>

            <div>
              <label className={labelClass}>Price (₦)</label>
              <input
                type="number"
                min="0"
                step="any"
                name="price"
                value={sForm.price}
                onChange={handleChange}
                className={inputClass}
                placeholder="0000"
              />
              {hasSubs && (
                <p className="mt-1 text-xs text-gray-400">
                  Used by any sub service that has no price of its own.
                </p>
              )}
              {!hasSubs && <UnitPicker value={unit} onChange={setUnit} />}
            </div>
          </section>

          {/* 2. Sub services */}
          <section className={`${card} flex flex-col gap-3`}>
            <h3 className="font-semibold">2. Sub services</h3>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hasSubs}
                onChange={(e) => toggleHasSubs(e.target.checked)}
                className="h-4 w-4 accent-[#d4a63a]"
              />
              This service has sub services (e.g. types, styles, sizes)
            </label>

            {hasSubs && (
              <>
                {sForm.variants.map((v, i) => (
                  <div key={v.id} className="rounded-lg border border-white/10 p-3">
                    <div className="mb-2 flex justify-between text-sm">
                      <p className="font-semibold">Sub service {i + 1}</p>
                      <button
                        type="button"
                        onClick={() => removeSub(v.id)}
                        className="text-xs text-red-300 hover:underline"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="flex flex-col gap-2">
                      <input
                        value={v.name}
                        onChange={(e) => updateSub(v.id, "name", e.target.value)}
                        className={inputClass}
                        placeholder="Name e.g. Classic"
                      />
                      <textarea
                        value={v.description}
                        onChange={(e) => updateSub(v.id, "description", e.target.value)}
                        rows={2}
                        className={inputClass}
                        placeholder="Description (optional)"
                      />

                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={v.price}
                        onChange={(e) => updateSub(v.id, "price", e.target.value)}
                        className={inputClass}
                        placeholder="Price (optional)"
                      />
                      <UnitPicker
                        value={(v as SubService).unit ?? ""}
                        onChange={(u) => updateSub(v.id, "unit", u)}
                      />

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className={fileClass}
                        onChange={(e) => handleSubImage(v.id, e)}
                      />
                      {uploadingSub === v.id && (
                        <p className="text-xs text-gray-400">Uploading...</p>
                      )}
                      {v.image && (
                        <div className="flex items-end gap-3">
                          <div
                            role="img"
                            aria-label="Sub service picture preview"
                            className="h-16 w-16 rounded-lg bg-cover bg-center"
                            style={{ backgroundImage: `url(${v.image})` }}
                          />
                          <button
                            type="button"
                            onClick={() => setSubImage(v.id, null)}
                            className="text-xs text-red-300 hover:underline"
                          >
                            Remove picture
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addSub}
                  className="rounded-lg border border-dashed border-white/20 py-2 text-sm text-gray-200 hover:bg-white/10"
                >
                  + Add sub service
                </button>
              </>
            )}
          </section>

          {/* 3. Availability */}
          <section className={card}>
            <h3 className="mb-3 font-semibold">3. Availability and working hours</h3>

            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`rounded-full border px-3 py-1 text-sm ${
                    sForm.days.includes(day)
                      ? "border-[#d4a63a] bg-[#d4a63a] text-[#1e1b4b]"
                      : "border-white/20 text-gray-300"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-400">From</label>
                <input
                  type="time"
                  name="timeFrom"
                  value={sForm.timeFrom}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400">To</label>
                <input
                  type="time"
                  name="timeTo"
                  value={sForm.timeTo}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 4. Contact */}
          <section className={`${card} flex flex-col gap-4`}>
            <h3 className="font-semibold">4. Contact</h3>

            <div>
              <label className={labelClass}>Phone number *</label>
              <PhoneInput
                defaultCountry="NG"
                addInternationalOption={false}
                value={sForm.phone}
                onChange={(value) =>
                  setSForm((prev) => ({ ...prev, phone: value ?? "" }))
                }
                placeholder="Enter phone number"
              />
            </div>

            <div>
              <label className={labelClass}>Location</label>
              <input
                name="location"
                value={sForm.location}
                onChange={handleChange}
                className={inputClass}
                placeholder="Port Harcourt, Rivers"
              />
            </div>

            <div>
              <label className={labelClass}>Social media handle</label>
              <input
                name="social"
                value={sForm.social}
                onChange={handleChange}
                className={inputClass}
                placeholder="@yourhandle"
              />
            </div>
          </section>
          {/* 5. Transport fare */}
          <section className={`${card} lg:col-span-2`}>
            <h3 className="font-semibold">5. Home service transport fare (₦)</h3>
            <p className="mb-3 mt-1 text-xs text-gray-400">
              Only if you go to the customer. Leave an area empty if you don&apos;t cover it.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {ZONES.map(([key, label]) => (
                <div key={key}>
                  <label className={labelClass}>{label}</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={transport[key] ?? ""}
                    onChange={(e) => setTransport((prev) => ({ ...prev, [key]: e.target.value }))}
                    className={inputClass}
                    placeholder="e.g. 2000"
                  />
                </div>
              ))}
            </div>
          </section>
        </fieldset>

        {sError && <p className="mt-4 text-sm text-red-300">{sError}</p>}

        <div className="mt-4 flex justify-end gap-3">
          {locked ? (
            <button
              type="button"
              onClick={() => setLocked(false)}
              className="rounded-lg bg-[#c4b5fd] px-6 py-2 text-sm font-semibold text-gray-900 hover:brightness-95"
            >
              Edit
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={saving || busy}
                className="rounded-lg border border-white/20 px-5 py-2 text-sm text-gray-200 hover:bg-white/10 disabled:opacity-60"
              >
                Save to draft
              </button>
              <button
                type="button"
                onClick={() => handleSave("live")}
                disabled={saving || busy}
                className="rounded-lg bg-[#d4a63a] px-5 py-2 text-sm font-semibold text-[#1e1b4b] disabled:opacity-60"
              >
                {saving ? "Saving..." : "Publish live"}
              </button>
            </>
          )}
        </div>
      </div>
    );
}