"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Home } from "lucide-react";
import PhoneInput, {
  isValidPhoneNumber,
  getCountryCallingCode,
} from "react-phone-number-input";
import type { Country } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { categories, emptyBusiness } from "./types";
import type { Business } from "./types";
import { inputClass, labelClass } from "./ui";
import { validateImage } from "./useImagePreview";
import { uploadImage } from "./uploadImage";
import { createClient } from "../../lib/supabase/client";
import BankSelect from "./BankSelect";

// The Products/Services tabs read this to know which store is active
const STORE_KEY = "localspace_store_id";

const countries = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "United Kingdom",
  "United States",
  "Canada",
  "Other",
];

// max digits after the country code
const MAX_NATIONAL: Record<string, number> = {
  NG: 10,
  GH: 9,
  KE: 9,
  ZA: 9,
  GB: 10,
  US: 10,
  CA: 10,
};

type Props = {
  onNameChange?: (name: string) => void;
};

function BusinessTabInner({ onNameChange }: Props) {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const [business, setBusiness] = useState<Business>({ ...emptyBusiness });
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [sellerType, setSellerType] = useState<"store" | "service" | null>(null);
  const [phoneCountry, setPhoneCountry] = useState<Country | undefined>("NG");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [justCreated, setJustCreated] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [isCreated, setIsCreated] = useState(false);
  const [businessMode, setBusinessMode] = useState<"single" | "duo">("single");
  const [locked, setLocked] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const [accountName, setAccountName] = useState("");

  const accountEmail = useRef("");
  // true while the seller is editing, so a late reload can't lock the form
  const editing = useRef(false);
  const lastType = useRef(typeParam);

  // Username and email come from the logged-in account
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      accountEmail.current = u.email ?? "";
      setUsername(u.user_metadata?.full_name ?? u.email?.split("@")[0] ?? "");
      setBusiness((prev) => ({ ...prev, email: prev.email || (u.email ?? "") }));
    });
  }, []);

  // Load the business (draft or created) that matches ?type
  useEffect(() => {
    let cancelled = false;
    const wanted =
      typeParam === "store" || typeParam === "service" ? typeParam : null;

    if (lastType.current !== typeParam) {
      lastType.current = typeParam;
      editing.current = false;
      setLoading(true);
    }

    if (editing.current) return;

    setSaved(false);
    setJustCreated(false);
    setError("");
    setAccountName("");

    fetch("/api/stores/me")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        if (cancelled || editing.current) return;

        const list: any[] = data?.businesses ?? [];
        const match = wanted
          ? list.find((b) => b.seller_type === wanted)
          : list[0];

        if (match) {
          setLocked(true);
          setStoreId(String(match.id));
          setIsCreated(match.is_created !== false);
          setSellerType(match.seller_type ?? wanted);
          setBusinessMode(match.business_mode === "duo" ? "duo" : "single");
          setCountry(match.country || "Nigeria");
          setLogoUrl(match.logo_url ?? null);

          setBusiness((prev) => ({
            ...prev,
            name: match.name ?? "",
            description: match.description ?? "",
            category: match.category ?? "",
            phone: match.phone ?? "",
            email: match.email || accountEmail.current || prev.email,
            address: match.address ?? "",
            location: match.location ?? "",
            bankName: match.bank_name ?? "",
            accountNumber: match.account_number ?? "",
          }));

          onNameChange?.(match.name ?? "");

          try {
            localStorage.setItem(STORE_KEY, String(match.id));
          } catch {}
        } else {
          // nothing saved for this type yet: start a fresh form
          setLocked(false);
          setStoreId(null);
          setIsCreated(false);
          setSellerType(wanted);
          setBusinessMode("single");
          setCountry("Nigeria");
          setLogoUrl(null);
          setBusiness({ ...emptyBusiness, email: accountEmail.current });
          onNameChange?.("");
        }

        setLoading(false);
      })
      // stays disabled, so a failed load can't create a second business
      .catch(() => {
        if (!cancelled) {
          setError("Could not load your business. Refresh the page.");
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeParam]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;

    setBusiness((prev) => ({ ...prev, [name]: value }));

    if (name === "name") onNameChange?.(value);

    setSaved(false);
    setError("");
  };

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const err = validateImage(file);

    if (err) {
      setError(err);
      e.target.value = "";
      return;
    }

    setError("");
    setSaved(false);
    setUploading(true);

    try {
      setLogoUrl(await uploadImage(file));
    } catch (uploadErr) {
      setError(
        uploadErr instanceof Error
          ? uploadErr.message
          : "Could not upload image."
      );
      e.target.value = "";
    } finally {
      setUploading(false);
    }
  };

  // checks the form; returns cleaned values, or null (and shows the error)
  const validate = () => {
    if (uploading) return null;

    const fail = (msg: string) => {
      setError(msg);
      setSaved(false);
      return null;
    };

    if (!business.name.trim()) return fail("Enter your business name.");
    if (!sellerType)
      return fail("Select your business profile: Store owner or Service provider.");
    if (!business.category) return fail("Select a business category.");
    if (!business.phone.trim()) return fail("Enter your business phone number.");
    if (!isValidPhoneNumber(business.phone))
      return fail("Enter a valid phone number.");

    const email = business.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return fail("Enter a valid business email.");

    const accountNumber = business.accountNumber.trim();
    if (accountNumber && !/^\d{10}$/.test(accountNumber))
      return fail("Account number must be 10 digits.");

    return { email, accountNumber };
  };

  const buildBody = (email: string, accountNumber: string) => ({
    name: business.name.trim(),
    description: business.description.trim(),
    category: business.category,
    phone: business.phone,
    email,
    address: business.address.trim(),
    location: business.location.trim(),
    logo_url: logoUrl,
    seller_type: sellerType,
    country,
    bank_name: business.bankName.trim(),
    account_number: accountNumber,
    business_mode: businessMode,
  });

  // SAVE: first time saves a draft to the database, later saves update it
  const handleSave = async () => {
    const v = validate();
    if (!v) return;

    setError("");
    setSaving(true);

    try {
      const res = await fetch(
        storeId ? `/api/stores/${storeId}` : "/api/stores",
        {
          method: storeId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildBody(v.email, v.accountNumber)),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save your info.");

      if (data.id != null) {
        setStoreId(String(data.id));
        try {
          localStorage.setItem(STORE_KEY, String(data.id));
        } catch {}
      }

      editing.current = false;
      setJustCreated(false);
      setAccountName(data.accountName ?? "");
      setSaved(true);
      setLocked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaved(false);
    } finally {
      setSaving(false);
    }
  };

  // CREATE: makes the saved draft live. Works once only.
  const handleCreate = async () => {
    if (!storeId || isCreated) return;

    setError("");
    setSaving(true);

    try {
      const res = await fetch(`/api/stores/${storeId}/create`, {
        method: "POST",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(data.error || "Could not create your business space.");

      setIsCreated(true);
      setJustCreated(true);
      setSaved(true);
      setLocked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaved(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Heading row: title on the left, Home button on the right */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#d4a63a]">
            Business information
          </h1>
          <p className="mt-1 text-sm text-gray-300">
            {loading
              ? "Loading your business..."
              : isCreated
              ? "Edit your business information"
              : "Register your business here"}
          </p>
        </div>

        <Link
          href="/customer"
          className="flex items-center gap-2 rounded-full bg-[#d4a63a] px-5 py-2 text-sm font-semibold text-[#1e1b4b] transition hover:brightness-95"
        >
          <Home size={16} />
          Home
        </Link>
      </div>

      <div className="mx-auto max-w-2xl rounded-3xl border border-white/20 bg-white/10 p-4 shadow-[0_8px_30px_rgba(0,0,0,0.3)] backdrop-blur-md sm:p-6 md:p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div
            role="img"
            aria-label="Business logo preview"
            className="h-20 w-20 shrink-0 rounded-full border-2 border-white/20 bg-[#c4b5fd] bg-cover bg-center"
            style={logoUrl ? { backgroundImage: `url(${logoUrl})` } : undefined}
          />
        </div>

        {saved && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-green-400/30 bg-green-500/10 px-4 py-2 text-sm text-green-300"
          >
            {justCreated
              ? `Business space created! You can now add your ${
                  sellerType === "store" ? "products" : "services"
                }.`
              : isCreated
              ? "Business information saved."
              : "Information saved. Now click Create business space."}
            {accountName && (
              <p>Account name: {accountName}. Edit if this isn&apos;t you.</p>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        <fieldset
          disabled={locked || loading}
          className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0 disabled:opacity-70"
        >
          <label className={labelClass}>Business logo</label>
          <div className="flex items-center gap-3">
            <label
              htmlFor="business-logo"
              className="cursor-pointer rounded-full bg-[#c4b5fd] px-5 py-2 text-sm font-medium text-gray-900 transition hover:brightness-95"
            >
              Choose File
            </label>

            <input
              id="business-logo"
              key={fileKey}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleLogo}
            />

            {logoUrl && (
              <button
                type="button"
                onClick={() => {
                  setLogoUrl(null);
                  setFileKey((k) => k + 1);
                  setSaved(false);
                  setError("");
                }}
                className="shrink-0 rounded-full border border-red-400/40 px-4 py-1.5 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
              >
                Remove
              </button>
            )}
          </div>

          <div>
            <label className={labelClass}>Username</label>
            <input
              value={username}
              readOnly
              className={`${inputClass} cursor-not-allowed opacity-70`}
            />
          </div>

          <div>
            <label className={labelClass}>Business name *</label>
            <input
              name="name"
              value={business.name}
              onChange={handleChange}
              className={inputClass}
              placeholder="e.g. Local Space"
            />
          </div>

          {/* Business profile: Store owner or Service provider */}
          <div>
            <label className={labelClass}>Business profile *</label>

            <div className="mt-2 flex flex-wrap gap-3">
              {(
                [
                  ["store", "Store owner"],
                  ["service", "Service provider"],
                ] as const
              ).map(([value, label]) => {
                const selected = sellerType === value;

                return (
                  <button
                    key={value}
                    type="button"
                    // can't change the profile once the business space is created
                    disabled={isCreated}
                    onClick={() => {
                      setSellerType(value);
                      setSaved(false);
                      setError("");
                    }}
                    className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition disabled:cursor-not-allowed ${
                      selected
                        ? "border-[#d4a63a] bg-[#d4a63a]/15 text-[#d4a63a]"
                        : "border-white/20 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                        selected ? "border-[#d4a63a]" : "border-white/50"
                      }`}
                    >
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-[#d4a63a]" />
                      )}
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="mt-1 text-xs text-gray-400">
              Choose what you offer. This can&apos;t be changed after your
              business space is created.
            </p>
          </div>

          {/* Business type: Single or Duo */}
          <div>
            <label className={labelClass}>Business type</label>

            <div className="mt-2 flex flex-wrap gap-3">
              {(
                [
                  ["single", "Single business"],
                  ["duo", "Duo business"],
                ] as const
              ).map(([value, label]) => {
                const selected = businessMode === value;

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setBusinessMode(value);
                      setSaved(false);
                      setError("");
                    }}
                    className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition ${
                      selected
                        ? "border-[#d4a63a] bg-[#d4a63a]/15 text-[#d4a63a]"
                        : "border-white/20 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                        selected ? "border-[#d4a63a]" : "border-white/50"
                      }`}
                    >
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-[#d4a63a]" />
                      )}
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="mt-1 text-xs text-gray-400">
              Duo means you run both a store and a service. They stay two
              separate businesses.
            </p>
          </div>

          <div>
            <label className={labelClass}>Business description</label>
            <textarea
              name="description"
              value={business.description}
              onChange={handleChange}
              rows={4}
              className={inputClass}
              placeholder="Tell customers what you do and why they should choose you"
            />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className={labelClass}>Country / region</label>
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setSaved(false);
                }}
                className={`${inputClass} [&>option]:text-gray-900`}
              >
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Business location / city</label>
              <input
                name="location"
                value={business.location}
                onChange={handleChange}
                className={inputClass}
                placeholder="Port Harcourt, Rivers"
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Business category *</label>
            <select
              name="category"
              value={business.category}
              onChange={handleChange}
              className={`${inputClass} [&>option]:text-gray-900`}
            >
              <option value="">Select a category</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className={labelClass}>Phone number *</label>
              <PhoneInput
                international
                countryCallingCodeEditable={false}
                defaultCountry="NG"
                addInternationalOption={false}
                value={business.phone}
                onCountryChange={setPhoneCountry}
                className="flex h-[42px] items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 [&_option]:text-gray-900"
                numberInputProps={{
                  className:
                    "h-full w-full min-w-0 border-0 bg-transparent p-0 text-white outline-none placeholder:text-white/50",
                }}
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                  if (!/^\d$/.test(e.key) || e.ctrlKey || e.metaKey) return;

                  const input = e.currentTarget;
                  if (input.selectionStart !== input.selectionEnd) return;

                  const c = phoneCountry ?? "NG";
                  const calling = getCountryCallingCode(c);
                  const national = input.value
                    .replace(/\D/g, "")
                    .slice(calling.length);
                  const max = MAX_NATIONAL[c] ?? 10;

                  if (national.length >= max) e.preventDefault();
                }}
                onChange={(value) => {
                  let v = value ?? "";

                  const c = phoneCountry ?? "NG";
                  const calling = getCountryCallingCode(c);
                  const max = MAX_NATIONAL[c] ?? 10;
                  const digits = v.replace(/\D/g, "");

                  if (digits.length - calling.length > max) {
                    v = "+" + digits.slice(0, calling.length + max);
                  }

                  setBusiness((prev) => ({ ...prev, phone: v }));
                  setSaved(false);
                  setError("");
                }}
                placeholder="Enter phone number"
              />
            </div>

            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                name="email"
                value={business.email}
                onChange={handleChange}
                className={inputClass}
                placeholder="business@example.com"
              />
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className={labelClass}>Business bank name</label>
              <BankSelect
                value={business.bankName}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Account number</label>
              <input
                name="accountNumber"
                value={business.accountNumber}
                onChange={handleChange}
                className={inputClass}
                inputMode="numeric"
                maxLength={10}
                placeholder="0123456789"
              />
            </div>
          </div>
        </fieldset>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <button
            type="button"
            onClick={handleCreate}
            disabled={
              loading || isCreated || !storeId || !locked || saving || uploading
            }
            className="rounded-full bg-[#d4a63a] px-6 py-2.5 font-semibold text-[#1e1b4b] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving && !isCreated && locked
              ? "Creating..."
              : "Create business space"}
          </button>

          {locked ? (
            <button
              key="edit"
              type="button"
              onClick={() => {
                editing.current = true;
                setLocked(false);
                setSaved(false);
              }}
              disabled={saving || loading}
              className="rounded-full bg-[#d4a63a] px-6 py-2.5 font-semibold text-[#1e1b4b] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Edit business information
            </button>
          ) : (
            <button
              key="save"
              type="button"
              onClick={(e) => {
                // ignore the second click of a double-click on Edit
                if (e.detail > 1) return;
                handleSave();
              }}
              disabled={saving || uploading || loading}
              className="rounded-full bg-[#d4a63a] px-6 py-2.5 font-semibold text-[#1e1b4b] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save business information"}
            </button>
          )}
        </div>

        <p className="mt-3 text-center text-xs text-gray-400">
          {isCreated
            ? "Your business space is created. Use Edit to update its information."
            : locked
            ? "Information saved. Now click Create business space."
            : "Fill in your details and click Save, then create your business space."}
        </p>
      </div>
    </>
  );
}

export default function BusinessTab(props: Props) {
  return (
    <Suspense fallback={null}>
      <BusinessTabInner {...props} />
    </Suspense>
  );
}