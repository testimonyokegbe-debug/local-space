"use client";

import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Product, ProductVariant } from "./types";
import { inputClass, labelClass } from "./ui";
import { validateImage } from "./useImagePreview";
import { uploadImage } from "./uploadImage";

type Props = {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  storeId: number;
};

type Variant = ProductVariant & {
  compareAt?: string;
  weight?: string;
  attributes?: Record<string, string>;
};
const TYPES = ["Colour", "Size", "Scent"];
type Delivery = {
  local?: string | number | null;
  outskirts?: string | number | null;
  interstate?: string | number | null;
  pickup?: boolean;
};
type SavedProduct = Product & { status?: "draft" | "live"; extraImages?: string[]; delivery?: Delivery };

// these are stored as "Name: value" lines inside `details`
const META = [
  "Category",
  "Brand",
  "Length",
  "Width",
  "Height",
  "Weight",
  "Material",
] as const;
type Meta = Partial<Record<(typeof META)[number], string>>;

const splitDetails = (details: string) => {
  const meta: Meta = {};
  const custom: string[] = [];
  details.split("\n").forEach((line) => {
    const key = META.find((k) => line.startsWith(`${k}: `));
    if (key) meta[key] = line.slice(key.length + 2);
    else if (line.trim()) custom.push(line);
  });
  return { meta, custom: custom.join("\n") };
};

const cardClass = "flex min-w-0 flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5";
const toggleClass =
  "relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-white/20 transition checked:bg-[#d4a63a] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition after:content-[''] checked:after:translate-x-4";
const small = "rounded-lg border border-white/15 px-3 py-1.5 text-xs text-gray-200 hover:bg-white/10";
const MAX_PHOTOS = 5;

/* ---------- specifications and variations ---------- */

type Spec = { id: string; name: string; value: string; ticked?: boolean };
type Row = {
  id: string;
  name: string;
  price: string;
  quantity: string;
  image: string | null;
  included: boolean;
  compareAt: string;
  weight: string;
  attributes: Record<string, string>;
  extra: Record<string, string>; // values for columns the seller added
};

type DetailsProps = {
  productName: string;
  details: string;
  setDetails: (value: string) => void;
  hasVariants: boolean;
  setHasVariants: (value: boolean) => void;
  variants: ProductVariant[];
  setVariants: Dispatch<SetStateAction<ProductVariant[]>>;
  price: string;
  setPrice: (value: string) => void;
  quantity: string;
  setQuantity: (value: string) => void;
  setError: (message: string) => void;
  setUploading: (value: boolean) => void;
  meta: Meta;
  setMeta: Dispatch<SetStateAction<Meta>>;
  delivery: Delivery;
  setDelivery: Dispatch<SetStateAction<Delivery>>;
};

const MAX_VARIANTS = 100;

const variantError = (variants: ProductVariant[]) => {
  if (variants.length === 0) return "Add at least one sub product, or turn sub products off.";
  if (variants.length > MAX_VARIANTS) return `Keep it to ${MAX_VARIANTS} sub products or fewer.`;

  for (const v of variants) {
    if (!v.name.trim()) return "Give every sub product a name.";

    const price = Number(v.price);
    const quantity = Number(v.quantity);

    if (v.price.trim() === "" || !Number.isFinite(price) || price < 0)
      return `Enter a valid price for "${v.name}".`;
    if (v.quantity.trim() === "" || !Number.isSafeInteger(quantity) || quantity < 0)
      return `Enter a valid quantity for "${v.name}".`;
  }

  return "";
};

const parseSpecs = (details: string): Spec[] =>
  details
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const at = line.indexOf(": ");
      return {
        id: crypto.randomUUID(),
        name: at > -1 ? line.slice(0, at) : "",
        value: at > -1 ? line.slice(at + 2) : line,
        ticked: at > -1 && TYPES.includes(line.slice(0, at)),
      };
    });

const blankRow = (): Row => ({
  id: crypto.randomUUID(),
  name: "",
  price: "",
  quantity: "",
  image: null,
  included: true,
  compareAt: "",
  weight: "",
  attributes: {},
  extra: {},
});

const isFilled = (r: Row) =>
  Boolean(r.name.trim() || r.price || r.quantity || r.image || Object.values(r.extra).some(Boolean) || Object.values(r.attributes).some(Boolean));

const naira = (n: number) => `₦${n.toLocaleString()}`;

function ProductDetails(props: DetailsProps) {
  const { setDetails, setVariants, setError, setUploading, hasVariants, meta, setMeta } = props;

  const [specs, setSpecs] = useState(() => parseSpecs(props.details));
  // columns the seller added themselves (the id is the saved name at first)
  const [customs, setCustoms] = useState<{ id: string; name: string }[]>(() =>
    [...new Set((props.variants as Variant[]).flatMap((v) => Object.keys(v.attributes ?? {})))]
      .filter((key) => !TYPES.includes(key))
      .map((key) => ({ id: key, name: key }))
  );
  const [ticked, setTicked] = useState<string[]>(() =>
    TYPES.filter((t) => (props.variants as Variant[]).some((v) => v.attributes?.[t]))
  );
  // saved sub products, then one empty row ready for typing
  const [rows, setRows] = useState<Row[]>(() => [
    ...(props.variants as Variant[]).map((v) => ({
      ...blankRow(),
      ...v,
      compareAt: v.compareAt ?? "",
      weight: v.weight ?? "",
      attributes: v.attributes ?? {},
      extra: v.attributes ?? {},
    })),
    blankRow(),
  ]);
  const [perVariant, setPerVariant] = useState(() =>
    props.variants.some((v) => (v as Variant).weight)
  );
  const [unselected, setUnselected] = useState<string[]>([]);
  const [bulkPrice, setBulkPrice] = useState<string | null>(null); // null = box hidden
  const [bulkStock, setBulkStock] = useState<string | null>(null);

  const columnName = (c: { name: string }, i: number) => c.name.trim() || `Other ${i + 1}`;
  const filled = rows.filter(isFilled);
  const selected = filled.filter((r) => !unselected.includes(r.id));

  const sku = (name: string) =>
    [
      props.productName.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 3) || "SKU",
      name.replace(/[^a-z0-9]/gi, "").slice(0, 3),
    ]
      .join("-")
      .toUpperCase();

  useEffect(() => {
    setDetails(
      specs
        // with sub products, colour, size and scent live in the table instead
        .filter((s) => s.value.trim() && !(hasVariants && s.ticked))
        .map((s) => (s.name.trim() ? `${s.name.trim()}: ${s.value.trim()}` : s.value.trim()))
        .join("\n")
    );
  }, [specs, hasVariants, setDetails]);

  useEffect(() => {
    setVariants(
      rows
        .filter((r) => isFilled(r) && r.included)
        .map(
          (r) =>
            ({
              id: r.id,
              name: r.name.trim(),
              price: r.price,
              quantity: r.quantity,
              image: r.image,
              compareAt: r.compareAt,
              weight: perVariant ? r.weight : undefined,
              // only ticked columns are saved
              attributes: Object.fromEntries(
                [
                  ...ticked.map((t) => [t, r.attributes[t] ?? ""]),
                  ...customs.map((c, i) => [columnName(c, i), r.extra[c.id] ?? ""]),
                ].filter(([, value]) => value.trim())
              ),
            }) as Variant
        )
    );
  }, [rows, perVariant, ticked, customs, setVariants]);

  const updateSpec = (id: string, patch: Partial<Spec>) =>
    setSpecs((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  // as soon as the last row is used, a new empty one appears under it
  const updateRow = (id: string, patch: Partial<Row>) =>
    setRows((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
      return isFilled(next[next.length - 1]) ? [...next, blankRow()] : next;
    });

  const applyToSelected = () =>
    selected.forEach((r) =>
      updateRow(r.id, {
        ...(bulkPrice?.trim() ? { price: bulkPrice } : {}),
        ...(bulkStock?.trim() ? { quantity: bulkStock } : {}),
      })
    );

  // one file goes to one row; several files fill the rows in order
  const uploadTo = async (targets: Row[], e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files ?? []).slice(0, targets.length);
    if (files.length === 0) {
      input.value = "";
      return;
    }

    const error = files.map(validateImage).find(Boolean);
    if (error) {
      setError(error);
      input.value = "";
      return;
    }

    setError("");
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        updateRow(targets[i].id, { image: await uploadImage(files[i]) });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  const numberInput = (
    text: string,
    value: string,
    onChange: (v: string) => void,
    step = "any"
  ) => (
    <div>
      <label className={labelClass}>{text}</label>
      <input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        placeholder="0"
      />
    </div>
  );

  const prices = props.variants
    .filter((v) => v.price.trim() !== "" && Number.isFinite(Number(v.price)))
    .map((v) => Number(v.price));
  const stock = props.variants.reduce((sum, v) => sum + (Number(v.quantity) || 0), 0);
  const range = prices.length
    ? `${naira(Math.min(...prices))} – ${naira(Math.max(...prices))}`
    : "-";
  return (
    <>
      {/* right column */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section id="specs" className={cardClass}>
          <h3 className="font-semibold">2. Specifications <span className="text-xs font-normal text-gray-400">(Optional)</span></h3>

          {hasVariants && (
            <div className="flex flex-col gap-2 text-sm">
              {[
                [false, "Same for all variants"],
                [true, "Different per variant (set in table below)"],
              ].map(([value, text]) => (
                <label key={String(value)} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="spec-mode"
                    checked={perVariant === value}
                    onChange={() => setPerVariant(value as boolean)}
                    className="accent-[#c4b5fd]"
                  />
                  {text}
                </label>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {([
              ["Length", "cm", "e.g. 4.4"],
              ["Width", "cm", "e.g. 3.8"],
              ["Height", "cm", "e.g. 1.0"],
              ["Weight", "kg", "e.g. 0.05"],
            ] as const).map(([key, unit, hint]) => (
              <div key={key}>
                <label className={labelClass}>{key} ({unit})</label>
                <input
                  value={meta[key] ?? ""}
                  onChange={(e) => setMeta((m) => ({ ...m, [key]: e.target.value }))}
                  className={inputClass}
                  placeholder={hint}
                />
              </div>
            ))}
          </div>

          <p className="text-sm font-semibold">Category Attributes</p>
          <input
            value={meta.Material ?? ""}
            onChange={(e) => setMeta((m) => ({ ...m, Material: e.target.value }))}
            className={inputClass}
            placeholder="Material"
            aria-label="Material"
          />

          {!hasVariants && (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span>My product has:</span>
              {TYPES.map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={specs.some((s) => s.ticked && s.name === t)}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setSpecs((prev) =>
                        on
                          ? [...prev, { id: crypto.randomUUID(), name: t, value: "", ticked: true }]
                          : prev.filter((s) => !(s.ticked && s.name === t))
                      );
                    }}
                    className="accent-[#d4a63a]"
                  />
                  {t}
                </label>
              ))}
              <button type="button" onClick={() => setSpecs((prev) => [...prev, { id: crypto.randomUUID(), name: "", value: "" }])} className={small}>
                + Add
              </button>
            </div>
          )}

          {!hasVariants && specs.some((s) => s.ticked) && (
            <div className="grid gap-3 sm:grid-cols-3">
              {specs.filter((s) => s.ticked).map((s) => (
                <div key={s.id}>
                  <label className={labelClass}>{s.name}</label>
                  <input value={s.value} onChange={(e) => updateSpec(s.id, { value: e.target.value })} className={inputClass} placeholder={s.name} aria-label={s.name} />
                </div>
              ))}
            </div>
          )}

          {specs.filter((s) => !s.ticked).map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <input value={s.name} onChange={(e) => updateSpec(s.id, { name: e.target.value })} className={inputClass} placeholder="Name, e.g. Flavour" aria-label="Specification name" />
              <input value={s.value} onChange={(e) => updateSpec(s.id, { value: e.target.value })} className={inputClass} placeholder="Value" aria-label="Specification value" />
              <button type="button" onClick={() => setSpecs((prev) => prev.filter((x) => x.id !== s.id))} className="text-red-300" aria-label="Remove specification">✕</button>
            </div>
          ))}
        </section>

        <section className={cardClass}>
          <h3 className="font-semibold">3. Sub Products <span className="text-xs font-normal text-gray-400">(Optional)</span></h3>

          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" role="switch" checked={hasVariants} onChange={(e) => props.setHasVariants(e.target.checked)} className={toggleClass} />
            This product has sub products
          </label>

          {hasVariants && (
            <>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span>My sub products have:</span>
                {TYPES.map((t) => (
                  <label key={t} className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={ticked.includes(t)}
                      onChange={(e) => setTicked(TYPES.filter((x) => (x === t ? e.target.checked : ticked.includes(x))))}
                      className="accent-[#d4a63a]"
                    />
                    {t}
                  </label>
                ))}
                {customs.map((c) => (
                  <span key={c.id} className="flex items-center gap-1">
                    <input
                      value={c.name}
                      onChange={(e) => setCustoms((prev) => prev.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))}
                      className="w-32 rounded-lg bg-white/10 px-2 py-1 text-xs"
                      placeholder="e.g. Length"
                      aria-label="Name of your own column"
                    />
                    <button type="button" onClick={() => setCustoms((prev) => prev.filter((x) => x.id !== c.id))} className="text-red-300" aria-label={`Remove ${c.name || "column"}`}>✕</button>
                  </span>
                ))}
                {customs.length < 3 && (
                  <button type="button" onClick={() => setCustoms((prev) => [...prev, { id: crypto.randomUUID(), name: "" }])} className={small}>
                    + Add
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
                <span className="text-xs text-gray-400">Bulk Edit:</span>
                <button type="button" className={small} onClick={() => setBulkPrice(bulkPrice === null ? "" : null)}>Set Price</button>
                {bulkPrice !== null && (
                  <input type="number" min="0" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} className="w-24 rounded-lg bg-white/10 px-2 py-1 text-xs" placeholder="Price" aria-label="Bulk price" />
                )}
                <button type="button" className={small} onClick={() => setBulkStock(bulkStock === null ? "" : null)}>Set Stock</button>
                {bulkStock !== null && (
                  <input type="number" min="0" step="1" value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} className="w-20 rounded-lg bg-white/10 px-2 py-1 text-xs" placeholder="Stock" aria-label="Bulk stock" />
                )}
                <label className={`${small} cursor-pointer`}>
                  Upload Bulk Photos
                  <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => uploadTo(selected, e)} />
                </label>
                <button type="button" className={small} onClick={applyToSelected}>Apply to Selected</button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-xs">
                  <thead className="bg-white/5 text-gray-400">
                    <tr>
                      <th className="p-2">
                        <input
                          type="checkbox"
                          checked={filled.length > 0 && selected.length === filled.length}
                          onChange={(e) => setUnselected(e.target.checked ? [] : rows.map((r) => r.id))}
                          className="accent-[#d4a63a]"
                          aria-label="Select all"
                        />
                      </th>
                      {["Photo", "Sub Product", ...ticked, ...customs.map(columnName), "SKU (Auto)", "Weight", "Price (₦)", "Compare-at (₦)", "Stock Qty", "Status"].map((h, i) => (
                        <th key={`${h}-${i}`} className="p-2 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const title = row.name || "new sub product";
                      const field = (k: "price" | "compareAt" | "quantity", text: string, width: string) => (
                        <td className="p-1">
                          <input
                            type="number"
                            min="0"
                            value={row[k]}
                            onChange={(e) => updateRow(row.id, { [k]: e.target.value })}
                            className={`${width} rounded-lg bg-white/10 px-2 py-1.5`}
                            placeholder="0"
                            aria-label={`${text} for ${title}`}
                          />
                        </td>
                      );

                      return (
                        <tr key={row.id} className={`border-t border-white/10 ${row.included ? "" : "opacity-50"}`}>
                          <td className="p-2">
                            <input
                              type="checkbox"
                              checked={!unselected.includes(row.id)}
                              onChange={() => setUnselected((prev) => (prev.includes(row.id) ? prev.filter((x) => x !== row.id) : [...prev, row.id]))}
                              className="accent-[#d4a63a]"
                              aria-label={`Select ${title}`}
                            />
                          </td>
                          <td className="p-1">
                            <label
                              className="flex h-9 w-16 cursor-pointer items-center justify-center rounded-lg border border-dashed border-white/30 bg-cover bg-center text-[10px] text-gray-400"
                              style={row.image ? { backgroundImage: `url(${row.image})` } : undefined}
                            >
                              {!row.image && "Add photo"}
                              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => uploadTo([row], e)} aria-label={`Picture for ${title}`} />
                            </label>
                          </td>
                          <td className="p-1">
                            <input
                              value={row.name}
                              onChange={(e) => updateRow(row.id, { name: e.target.value })}
                              className="w-40 rounded-lg bg-white/10 px-2 py-1.5"
                              placeholder="Type name here"
                              aria-label="Sub product name"
                            />
                          </td>
                          {ticked.map((t) => (
                            <td key={t} className="p-1">
                              <input
                                value={row.attributes[t] ?? ""}
                                onChange={(e) => updateRow(row.id, { attributes: { ...row.attributes, [t]: e.target.value } })}
                                className="w-24 rounded-lg bg-white/10 px-2 py-1.5"
                                placeholder={t}
                                aria-label={`${t} for ${title}`}
                              />
                            </td>
                          ))}
                          {customs.map((c, i) => (
                            <td key={c.id} className="p-1">
                              <input
                                value={row.extra[c.id] ?? ""}
                                onChange={(e) => updateRow(row.id, { extra: { ...row.extra, [c.id]: e.target.value } })}
                                className="w-24 rounded-lg bg-white/10 px-2 py-1.5"
                                placeholder={columnName(c, i)}
                                aria-label={`${columnName(c, i)} for ${title}`}
                              />
                            </td>
                          ))}
                          <td className="p-2">{row.name ? sku(row.name) : "-"}</td>
                          <td className="p-2">
                            {perVariant ? (
                              <input
                                value={row.weight}
                                onChange={(e) => updateRow(row.id, { weight: e.target.value })}
                                className="w-20 rounded-lg bg-white/10 px-2 py-1.5"
                                placeholder="e.g. 48g"
                                aria-label={`Weight for ${title}`}
                              />
                            ) : meta.Weight ? (
                              `${meta.Weight} kg`
                            ) : (
                              "-"
                            )}
                          </td>
                          {field("price", "Price", "w-24")}
                          {field("compareAt", "Compare-at price", "w-24")}
                          {field("quantity", "Stock", "w-16")}
                          <td className="p-2">
                            <input type="checkbox" role="switch" checked={row.included} onChange={(e) => updateRow(row.id, { included: e.target.checked })} className={toggleClass} aria-label={`Sell ${title}`} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {prices.length > 0 && (
                <p className="self-end rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold">
                  Buyer Price Range on Storefront: {range}
                </p>
              )}
            </>
          )}
        </section>

        <section className={cardClass}>
          <div>
            <h3 className="font-semibold">4. Seller Delivery Rates <span className="text-xs font-normal text-gray-400">(Optional)</span></h3>
            <p className="text-xs text-gray-400">Set your own delivery fees. LocalSpace does not fix your rates.</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ["local", "Local / Same City (₦)", "e.g. 1500"],
              ["outskirts", "Outskirts / Distant (₦)", "e.g. 3000"],
              ["interstate", "Interstate (₦)", "e.g. 5000"],
            ] as const).map(([key, text, hint]) => (
              <div key={key}>
                <label className={labelClass}>{text}</label>
                <input
                  type="number"
                  min="0"
                  value={props.delivery[key] ?? ""}
                  onChange={(e) => props.setDelivery((d) => ({ ...d, [key]: e.target.value }))}
                  className={inputClass}
                  placeholder={hint}
                />
              </div>
            ))}
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={props.delivery.pickup ?? false}
              onChange={(e) => props.setDelivery((d) => ({ ...d, pickup: e.target.checked }))}
              className="mt-1 accent-[#d4a63a]"
            />
            <span>
              Allow free store pickup
              <span className="block text-xs text-gray-400">Buyers can choose to pick up directly from your store location for ₦0</span>
            </span>
          </label>
        </section>
      </div>

      {/* left column, under Basic Information */}
      <section className={`${cardClass} self-stretch lg:col-start-1 lg:row-start-2`}>
        <h3 className="font-semibold">5. Base Pricing &amp; Inventory</h3>
        {hasVariants ? (
          <div className="text-sm">
            <p>✓ Managed by sub products: Price range {range} | Total stock: {stock} units</p>
            <p className="mt-1 text-xs text-gray-400">Pricing and inventory auto-sync from your sub-products</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {numberInput("Price (₦) *", props.price, props.setPrice)}
            {numberInput("Quantity *", props.quantity, props.setQuantity, "1")}
          </div>
        )}
      </section>
    </>
  );
}

/* ---------- products tab ---------- */

export default function ProductsTab({ products, setProducts, storeId }: Props) {
  const router = useRouter();
  const editParam = useSearchParams().get("edit");
  const [editingDraft, setEditingDraft] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pQuantity, setPQuantity] = useState("");
  const [pImage, setPImage] = useState<string | null>(null);
  const [pDetails, setPDetails] = useState("");
  const [pDescription, setPDescription] = useState("");
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [pError, setPError] = useState("");
  const [meta, setMeta] = useState<Meta>({});
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [delivery, setDelivery] = useState<Delivery>({});
  // a published product stays locked until Edit is tapped
  const [locked, setLocked] = useState(false);

  const openEdit = (product: SavedProduct) => {
    const isDraft = product.status === "draft";
    // a draft saves empty boxes as placeholders, so show them empty again
    const blank = (value: string) => (isDraft && Number(value) === 0 ? "" : String(value));

    setPName(isDraft && product.name === "Untitled product" ? "" : product.name);
    setPPrice(blank(product.price));
    setPQuantity(blank(product.quantity));
    setPImage(product.image);
    const parsed = splitDetails(product.details ?? "");
    setPDetails(parsed.custom);
    setMeta(parsed.meta);
    setExtraImages(product.extraImages ?? []);
    setDelivery(product.delivery ?? {});
    setPDescription(product.description ?? "");
    setHasVariants((product.variants?.length ?? 0) > 0);
    setVariants(product.variants ?? []);
    setPError("");
    setFileKey((key) => key + 1);
    setEditingId(product.id);
    setEditingDraft(isDraft);
    setLocked(!isDraft);
  };

  // empty everything, so the next product starts fresh
  const resetForm = () => {
    setPName("");
    setPPrice("");
    setPQuantity("");
    setPImage(null);
    setExtraImages([]);
    setDelivery({});
    setPDetails("");
    setPDescription("");
    setMeta({});
    setHasVariants(false);
    setVariants([]);
    setPError("");
    setEditingId(null);
    setEditingDraft(false);
    setLocked(false);
    setLoading(false);
    setFileKey((key) => key + 1);
  };

  // runs when the page opens and whenever ?edit=<id> changes
  useEffect(() => {
    let cancelled = false;
    resetForm();

    if (editParam) {
      setLoading(true);
      fetch(`/api/products/${editParam}?includeDrafts=1`)
        .then(async (res) => {
          if (!res.ok) throw new Error();
          const product = await res.json();
          if (cancelled) return;
          openEdit(product);
          setLoading(false);
        })
        // stays disabled, so a failed load can't create a second copy
        .catch(() => {
          if (!cancelled) setPError("Could not load this product. Refresh the page.");
        });
    }

    return () => {
      cancelled = true;
    };
  }, [editParam]);

  const photos = [...(pImage ? [pImage] : []), ...extraImages];

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files ?? []).slice(0, MAX_PHOTOS - photos.length);
    const error = files.map(validateImage).find(Boolean);

    if (error) {
      setPError(error);
      input.value = "";
      return;
    }

    setPError("");
    setUploading(true);

    try {
      const urls: string[] = [];
      for (const file of files) urls.push(await uploadImage(file));
      const all = [...photos, ...urls];
      setPImage(all[0] ?? null);
      setExtraImages(all.slice(1));
    } catch (err) {
      setPError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  const removePhoto = (index: number) => {
    const rest = photos.filter((_, i) => i !== index);
    setPImage(rest[0] ?? null);
    setExtraImages(rest.slice(1));
  };

  /* ---------- save ---------- */

  const handleSave = async (status: "draft" | "live") => {
    if (saving || uploading || loading) return;
    const isLive = status === "live"; // drafts can be unfinished

    const name = pName.trim();
    let price = Number(pPrice);
    let quantity = Number(pQuantity);
    let cleanVariants: ProductVariant[] = [];

    if (isLive && !name) {
      setPError("Enter the product name.");
      return;
    }

    if (isLive && !meta.Category?.trim()) {
      setPError("Choose a category.");
      return;
    }

    if (hasVariants) {
      const error = isLive ? variantError(variants) : "";
      if (error) {
        setPError(error);
        return;
      }

      cleanVariants = variants;
      // the product shows the lowest price and the total stock
      price = variants.length ? Math.min(...variants.map((v) => Number(v.price))) : 0;
      quantity = variants.reduce((sum, v) => sum + Number(v.quantity), 0);
    } else if (isLive && (pPrice.trim() === "" || !Number.isFinite(price) || price < 0)) {
      setPError("Enter a valid price.");
      return;
    } else if (isLive && (pQuantity.trim() === "" || !Number.isSafeInteger(quantity) || quantity < 0)) {
      setPError("Enter a valid quantity (whole number).");
      return;
    }

    if (isLive && !pImage) {
      setPError("Add at least one photo.");
      return;
    }

    const details = [
      ...META.filter((k) => meta[k]?.trim()).map((k) => `${k}: ${meta[k]!.trim()}`),
      pDetails.trim(),
    ]
      .filter(Boolean)
      .join("\n");
    const description = pDescription.trim();

    setSaving(true);

    try {
      const res = await fetch(
        editingId ? `/api/products/${editingId}` : "/api/products",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            store_id: storeId,
            name,
            price,
            quantity,
            image: pImage,
            details,
            description,
            variants: cleanVariants,
            extraImages,
            delivery,
            status,
          }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.error || "Could not save product.");

      const saved: SavedProduct = {
        id: data.id,
        name: data.name,
        price: String(data.price),
        quantity: String(data.quantity),
        image: data.image,
        details: data.details ?? details,
        description: data.description ?? description,
        variants: data.variants ?? cleanVariants,
        status,
        extraImages,
        delivery: data.delivery ?? delivery,
      };

      setProducts((prev) =>
        editingId
          ? prev.map((product) => (product.id === editingId ? saved : product))
          : [...prev, saved]
      );

      resetForm();
      router.push("/seller/catalogue?type=store");
    } catch (err) {
      setPError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const missing = [
    pName.trim(),
    meta.Category?.trim(),
    pImage,
    hasVariants ? !variantError(variants) : pPrice.trim() && pQuantity.trim(),
  ].filter((done) => !done).length;

  const actions = locked ? (
    <button type="button" onClick={() => setLocked(false)} className="rounded-lg bg-[#c4b5fd] px-6 py-2 text-sm font-semibold text-[#1e1b4b] hover:brightness-95">
      Edit
    </button>
  ) : (
    <div className="flex gap-3">
      {(!editingId || editingDraft) && (
        <button type="button" onClick={() => handleSave("draft")} disabled={saving || uploading || loading} className="rounded-lg border border-white/20 px-5 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-60">
          Save as Draft
        </button>
      )}
      <button type="button" onClick={() => handleSave("live")} disabled={saving || uploading || loading} className="rounded-lg bg-[#d4a63a] px-5 py-2 text-sm font-semibold text-[#1e1b4b] hover:brightness-95 disabled:opacity-60">
        {saving ? "Saving..." : editingId && !editingDraft ? "Save changes" : "Publish Product"}
      </button>
    </div>
  );

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-[#d4a63a]">{editingDraft ? "Edit Draft" : locked ? "Product" : editingId ? "Edit Product" : "Add New Product"}</h1>
          <p className="text-xs text-gray-400">
            {locked ? "Published. Tap Edit to make changes." : "Fill in your product details and start selling • Fields marked * are required"}
          </p>
        </div>
        {locked && actions}
      </header>

      <fieldset disabled={locked || loading} className="min-w-0">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:grid-rows-[auto_1fr]">
          <section className={`${cardClass} lg:col-start-1 lg:row-start-1`}>
            <div>
              <h3 className="font-semibold">1. Basic Information <span className="text-red-300">*</span></h3>
              <p className="text-xs text-gray-400">Required</p>
            </div>
            <div>
              <label className={labelClass}>Product title *</label>
              <input value={pName} onChange={(e) => setPName(e.target.value)} className={inputClass} placeholder="e.g. AcousticPro X10 Wireless Headphones" />
            </div>
            <div>
              <label className={labelClass}>Category *</label>
              <input value={meta.Category ?? ""} onChange={(e) => setMeta({ ...meta, Category: e.target.value })} list="categories" className={inputClass} placeholder="Choose or type a category" />
              <datalist id="categories">
                {["Tech", "Gadgets & Electronics", "Fashion", "Beauty", "Home & Kitchen", "Food & Drinks", "Health", "Others"].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className={labelClass}>Brand (optional)</label>
              <input value={meta.Brand ?? ""} onChange={(e) => setMeta({ ...meta, Brand: e.target.value })} className={inputClass} placeholder="e.g. AcousticPro" />
            </div>
            <div>
              <label className={labelClass}>Description</label>
              <textarea value={pDescription} onChange={(e) => setPDescription(e.target.value)} rows={5} className={inputClass} placeholder="Tell customers more about this product..." />
            </div>
            <div>
              <p className={labelClass}>Product Media *</p>
              <div className="flex flex-wrap gap-3">
                {photos.map((url, i) => (
                  <div key={`${url}-${i}`} className="relative h-20 w-20 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${url})` }}>
                    {!locked && (
                      <button type="button" onClick={() => removePhoto(i)} className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-xs" aria-label={`Remove photo ${i + 1}`}>✕</button>
                    )}
                    {i === 0 && <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-[10px]">Cover image</span>}
                  </div>
                ))}
                {!locked && photos.length < MAX_PHOTOS && (
                  <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-white/30 text-xs text-gray-300">
                    {uploading ? "Uploading..." : "+ Add photo"}
                    <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handlePhotos} />
                  </label>
                )}
              </div>
              <p className="mt-2 text-xs text-gray-400">(At least 1 photo required, up to {MAX_PHOTOS} photos)</p>
            </div>
          </section>

          <ProductDetails
            key={fileKey}
            productName={pName}
            details={pDetails}
            setDetails={setPDetails}
            hasVariants={hasVariants}
            setHasVariants={setHasVariants}
            variants={variants}
            setVariants={setVariants}
            price={pPrice}
            setPrice={setPPrice}
            quantity={pQuantity}
            setQuantity={setPQuantity}
            setError={setPError}
            setUploading={setUploading}
            meta={meta}
            setMeta={setMeta}
            delivery={delivery}
            setDelivery={setDelivery}
          />
        </div>
      </fieldset>

      {pError && (
        <p role="alert" className="mt-6 rounded-xl bg-red-400/20 p-3 text-sm text-red-300">{pError}</p>
      )}

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p className="text-sm text-gray-300">{locked ? "" : `Missing required fields: ${missing}`}</p>
        {actions}
      </footer>
    </>
  );
}