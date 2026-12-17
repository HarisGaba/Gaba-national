import type { Metadata } from "next";
import Link from "next/link";
import { getProducts, getSettings } from "@/lib/content";
import { BrandMark, productsOfBrand } from "@/components/home/Brands";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Icon } from "@/components/ui/Icon";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: "Top Brands",
    description: `Authorised dealer of ${s.brands.map((b) => b.name).join(", ")}. Genuine products with official warranty at ${s.brand.name}, Karachi.`,
  };
}

export default async function BrandsPage() {
  const [settings, products] = await Promise.all([getSettings(), getProducts()]);
  return (
    <div>
      <div className="border-b border-line bg-brand-wash bg-surface">
        <div className="container-page py-10 sm:py-14">
          <Breadcrumbs items={[{ label: "Brands" }]} />
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Top Brands</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">Genuine products with official company warranty from the brands Pakistan trusts. Pick a brand to see everything we stock.</p>
        </div>
      </div>
      <div className="container-page py-10">
        {settings.brands.length ? (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {settings.brands.map((b) => {
              const count = productsOfBrand(products, b).length;
              return (
                <li key={b.slug}>
                  <Link href={`/brands/${b.slug}`} className="group flex h-full flex-col items-center rounded-2xl border border-line bg-white p-6 text-center transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-xl">
                    <span className="grid h-16 w-full place-items-center">
                      <BrandMark brand={b} className="sm:text-3xl" />
                    </span>
                    {b.tagline && <span className="mt-3 text-sm text-ink-soft">{b.tagline}</span>}
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-bold uppercase tracking-wider text-brand">
                      {count > 0 ? `${count} ${count === 1 ? "product" : "products"}` : "Ask for prices"} <Icon name="arrow" size={13} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted">No brands listed yet.</p>
        )}
      </div>
    </div>
  );
}
