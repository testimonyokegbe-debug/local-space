import Link from "next/link";
import Image from "next/image";

export default function ItemResultCard({
  item,
  href,
}: {
  item: Record<string, any>;
  href: string;
}) {
  const img = Array.isArray(item.images)
    ? item.images[0]
    : (item.image ?? item.image_url ?? null);
  const price = item.price ?? item.price_from ?? item.min_price ?? null;

  return (
    <Link href={href} className="overflow-hidden rounded-2xl bg-[#2e2a7a]">
      <div className="h-44 w-full overflow-hidden bg-[#1e1b4b]">
        {typeof img === "string" && img && (
          <Image
            src={img}
            alt={item.name}
            width={400}
            height={176}
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate font-semibold text-white">
            {item.name}
          </h3>
          {price != null && !isNaN(Number(price)) && (
            <span className="shrink-0 font-semibold text-[#c4b5fd]">
              ₦{Number(price).toLocaleString()}
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-sm text-neutral-300">
          by {item.business_name}
        </p>
      </div>
    </Link>
  );
}