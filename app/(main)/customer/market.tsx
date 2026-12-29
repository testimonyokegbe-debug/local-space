import Link from "next/link";
import { BriefcaseBusiness, Store, ShoppingBag } from "lucide-react";

const categories = [
  { label: "Service", text: "Book trusted local help", Icon: BriefcaseBusiness, href: "/Service" },
  { label: "Store", text: "Shop from local sellers", Icon: Store, href: "/store" },
];

export default function MarketPlace() {
  return (
    <section
      id="market"
      className="mx-auto w-full max-w-3xl scroll-mt-28 overflow-hidden rounded-3xl border border-white/25 bg-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-md"
    >
      <header className="flex items-center justify-between bg-[#f59e0b]/90 px-4 py-4 sm:px-6">
        <h2 className="flex-1 text-center text-xl font-bold text-neutral-900 sm:text-2xl">
          Explore Market Place
        </h2>
        <ShoppingBag className="h-7 w-7 text-neutral-900" />
      </header>

      <div className="px-4 pb-10 pt-8 text-center sm:px-6 sm:pb-14 sm:pt-10">
        <p className="text-sm text-white/80">
          Select a category below to browse available listings
        </p>

        {/* two columns on phones, original centered row from 640px up */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-6">
          {categories.map(({ label, text, Icon, href }) => (
            <Link
              key={label}
              href={href}
              className="flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-white/15 bg-[#332d83]/70 p-3 shadow-lg backdrop-blur-sm transition-shadow hover:shadow-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b] sm:h-56 sm:w-60 sm:gap-4"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-white sm:h-24 sm:w-24">
                <Icon className="h-8 w-8 text-[#1e1b4b] sm:h-12 sm:w-12" strokeWidth={1.75} />
              </span>
              <span>
                <span className="block text-base font-bold text-white sm:text-xl">{label}</span>
                <span className="mt-1 block text-xs text-white/75">{text}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}