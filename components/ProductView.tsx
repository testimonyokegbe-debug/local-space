"use client";

import { useState } from "react";
import { ArrowRight, FileText, Info, ShoppingCart } from "lucide-react";

export type ViewVariant = {
  id: string;
  name: string;
  price: number | null; // null means "use the product's price"
  quantity: number;
  image: string | null;
};

export type ViewProduct = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string | null;
  details: string;
  description: string;
  variants: ViewVariant[];
};

export default function ProductView({ product }: { product: ViewProduct }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [notice, setNotice] = useState("");

  const hasSubProducts = product.variants.length > 0;
  const selected = product.variants.find((v) => v.id === selectedId) ?? null;

  // the picked sub product changes the image, price and stock
  const image = selected?.image ?? product.image;
  const price = selected ? (selected.price ?? product.price) : product.price;
  const stock = selected ? selected.quantity : product.quantity;

  const needsPick = hasSubProducts && !selected;
  const soldOut = !needsPick && stock === 0;
  const disabled = needsPick || soldOut;

  const pick = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
    setQty(1);
    setNotice("");
  };

  const changeQty = (next: number) => {
    setQty(Math.min(Math.max(1, next), Math.max(stock, 1)));
  };

  // stock badge next to the price
  const badge =
    stock === 0
      ? {
          label: "Out of stock",
          className: "border-red-400/40 bg-red-400/10 text-red-300",
        }
      : stock <= 5
      ? {
          label: `Low stock · ${stock} left`,
          className: "border-amber-400/40 bg-amber-400/10 text-amber-300",
        }
      : {
          label: "In stock",
          className: "border-amber-400/40 bg-amber-400/10 text-amber-300",
        };

  const card = "rounded-2xl border border-white/10 bg-[#1a1745]";

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-[24rem_1fr]">
        {/* LEFT CARD: image + sub product thumbnails */}
        <div className={`${card} p-4`}>
          <div
            className="flex aspect-square w-full items-center justify-center rounded-xl bg-white/5 bg-cover bg-center text-sm text-gray-400"
            style={image ? { backgroundImage: `url(${image})` } : undefined}
          >
            {!image && "No image"}
          </div>

          {hasSubProducts && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                Sub products
                {selected && (
                  <span className="ml-2 normal-case tracking-normal text-[#f59e0b]">
                    · {selected.name}
                  </span>
                )}
              </p>

              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const isSelected = v.id === selectedId;

                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => pick(v.id)}
                      title={v.name}
                      aria-label={v.name}
                      aria-pressed={isSelected}
                      className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border-2 bg-white/5 bg-cover bg-center p-1 text-center text-[10px] leading-tight text-gray-200 transition ${
                        isSelected
                          ? "border-[#f59e0b]"
                          : "border-white/15 hover:border-[#f59e0b]/60"
                      }`}
                      style={
                        v.image
                          ? { backgroundImage: `url(${v.image})` }
                          : undefined
                      }
                    >
                      {!v.image && v.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT CARD: name, rating, price, quantity + add to cart, buy now */}
        <div className={`${card} flex flex-col gap-5 p-6`}>
          <h1 className="text-3xl font-bold md:text-4xl">{product.name}</h1>

          {/* Rating */}
          <div className="flex items-center gap-2 text-sm">
            <span className="tracking-wider text-white/20">★★★★★</span>
            <span className="text-neutral-400">No ratings yet</span>
          </div>

          {/* Price + stock badge */}
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-3xl font-bold text-[#c4b5fd]">
              ₦{price.toLocaleString()}
            </p>

            {!needsPick && (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${badge.className}`}
              >
                {badge.label}
              </span>
            )}
          </div>

          {/* Quantity + Add to cart on the same line */}
          <div className="flex items-stretch gap-3">
            <div className="flex shrink-0 items-center rounded-xl border border-white/20 bg-white/5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => changeQty(qty - 1)}
                className="px-4 py-3 text-lg disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                −
              </button>

              <span className="min-w-8 text-center">{qty}</span>

              <button
                type="button"
                disabled={disabled}
                onClick={() => changeQty(qty + 1)}
                className="px-4 py-3 text-lg disabled:opacity-40"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={disabled}
              onClick={() => setNotice("Cart is coming soon.")}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#f59e0b] px-6 py-3 font-semibold text-[#1e1b4b] shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-40"
            >
              <ShoppingCart size={18} />
              Add to cart
            </button>
          </div>

          {/* Buy now below, full width */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setNotice("Checkout is coming soon.")}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#c4b5fd]/30 bg-[#3b2f85] px-6 py-3 font-semibold text-white transition hover:bg-[#4a3da0] disabled:opacity-40"
          >
            Buy now
            <ArrowRight size={18} />
          </button>

          {needsPick && (
            <p className="text-sm text-amber-300">
              Select a sub product to continue.
            </p>
          )}

          {soldOut && <p className="text-sm text-red-300">Out of stock.</p>}

          {notice && <p className="text-sm text-amber-300">{notice}</p>}
        </div>
      </div>

      {/* Details + description box, full width, two columns when both exist */}
      {(product.details || product.description) && (
        <div
          className={`${card} grid gap-8 p-6 ${
            product.details && product.description ? "md:grid-cols-2" : ""
          }`}
        >
          {product.details && (
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Info size={18} className="text-[#f59e0b]" />
                Product details
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-300">
                {product.details}
              </p>
            </div>
          )}

          {product.description && (
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <FileText size={18} className="text-[#f59e0b]" />
                Description
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-300">
                {product.description}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}