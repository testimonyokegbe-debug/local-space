// Replace: app/(main)/store/[id]/product/[productId]/page.tsx
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { pool } from "@/lib/db";
import CheckoutView from "@/components/CheckoutView";

type Props = { params: Promise<{ id: string; productId: string }> };

async function ProductCheckout({ params }: Props) {
  const { id, productId } = await params;

  const { rows } = await pool.query(
    `SELECT id, name, price, quantity, image, details, description, delivery
     FROM products
     WHERE id = $1 AND store_id = $2`,
    [productId, id]
  );
  const p = rows[0];
  if (!p) notFound();

  const { rows: variants } = await pool.query(
    `SELECT id, name, price, quantity, image
     FROM product_variants
     WHERE product_id = $1
     ORDER BY position, created_at`,
    [p.id]
  );

  return (
    <CheckoutView
      storeId={id}
      product={{
        id: p.id,
        name: p.name,
        price: Number(p.price),
        quantity: p.quantity,
        image: p.image,
        details: p.details ?? "",
        description: p.description ?? "",
        delivery: p.delivery ?? {},
      }}
      variants={variants.map((v) => ({
        id: v.id,
        name: v.name,
        price: v.price === null ? null : Number(v.price),
        quantity: v.quantity,
        image: v.image,
      }))}
    />
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="mt-12 text-center text-neutral-400">Loading...</p>}>
      <ProductCheckout params={params} />
    </Suspense>
  );
}