import Link from "next/link";
import type { BrandInfo, Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { SectionHeader } from "./Sections";

/** Products whose Brand field matches this brand (case-insensitive). */
export function productsOfBrand(products: Product[], brand: Pick<BrandInfo, "name">): Product[] {
  const name = brand.name.trim().toLowerCase();
  return products.filter((p) => p.vendor.trim().toLowerCase() === name);
}

/** The brand's uploaded logo, or its name as a coloured wordmark. */
export function BrandMark({ brand, className }: { brand: BrandInfo; className?: string }) {
  if (brand.logo) return <img src={brand.logo} alt={brand.name} loading="lazy" className={cn("max-h-12 w-auto max-w-[80%] object-contain", className)} />;
  return (
    <span className={cn("font-display text-xl font-black leading-none tracking-tight sm:text-2xl", className)} style={{ color: brand.color }}>
      {brand.name}
    </span>
  );
}

/** "Top brands" grid: one tile per brand, linking to /brands/<slug>. */
export function BrandsStrip({ title, subtitle, brands, products }: { title: string; subtitle?: string; brands: BrandInfo[]; products: Product[] }) {
  if (!brands.length) return null;
  return (
    <section className="container-page pt-12 sm:pt-16">
      <SectionHeader title={title || "Top Brands"} subtitle={subtitle} href="/brands" linkLabel="All brands" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {brands.map((b) => {
          const count = productsOfBrand(products, b).length;
          return (
            <li key={b.slug}>
              <Link
                href={`/brands/${b.slug}`}
                className="group relative flex h-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-line bg-white px-3 py-6 text-center transition duration-300 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_18px_40px_-22px_rgba(31,60,153,0.55)]"
              >
                <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100" style={{ background: b.color }} aria-hidden="true" />
                <span className="grid h-14 w-full place-items-center">
                  <BrandMark brand={b} />
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted group-hover:text-brand">
                  {count > 0 ? `${count} ${count === 1 ? "product" : "products"}` : "View range"} <Icon name="arrow" size={12} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
