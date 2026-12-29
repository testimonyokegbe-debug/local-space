"use client";

import { useState } from "react";
import Link from "next/link";
import { addToCart } from "@/lib/cart";

type Option = { name: string; price: number; image: string | null; stock: number };

type Props = {
  productId: string;
  name: string;
  price: number;
  image: string | null;
  stock: number;
  storeName: string;
  options: Option[]; // sub products, empty if there are none
};

export default function AddToCartButton(props: Props) {
  const [choosing, setChoosing] = useState(false);
  const [added, setAdded] = useState(false);

  const add = (option?: Option) => {
    addToCart({
      key: `${props.productId}:${option?.name ?? ""}`,
      productId: props.productId,
      name: props.name,
      option: option?.name ?? "",
      price: option?.price ?? props.price,
      image: option?.image ?? props.image,
      stock: option?.stock ?? props.stock,
      storeName: props.storeName,
    });
    setChoosing(false);
    setAdded(true);
  };

  const soldOut = props.stock <= 0;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={soldOut}
        onClick={() => (props.options.length > 0 ? setChoosing(!choosing) : add())}
        className="w-full rounded-lg border border-[#f59e0b]/60 px-4 py-1.5 text-xs font-medium text-[#f59e0b] hover:bg-[#f59e0b]/10 disabled:opacity-50"
      >
        {soldOut ? "Out of stock" : choosing ? "Close" : "Add to Cart"}
      </button>

      {choosing &&
        props.options.map((o) => (
          <button
            key={o.name}
            type="button"
            disabled={o.stock <= 0}
            onClick={() => add(o)}
            className="flex justify-between gap-2 rounded-lg bg-white/10 px-2 py-1.5 text-left text-xs hover:bg-white/20 disabled:opacity-50"
          >
            <span className="min-w-0 truncate">{o.name}</span>
            <span className="shrink-0">₦{o.price.toLocaleString()}</span>
          </button>
        ))}

      {added && (
        <Link href="/store/cart" className="text-center text-xs text-green-300 hover:underline">
          Added ✓ View cart
        </Link>
      )}
    </div>
  );
}