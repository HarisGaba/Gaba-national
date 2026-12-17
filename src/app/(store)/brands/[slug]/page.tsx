import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { categoryFamily, getCategories, getProducts, getSettings } from "@/lib/content";
import { BrandMark, productsOfBrand } from "@/components/home/Brands";
import { ShopView } from "@/components/shop/ShopView";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Icon } from "@/components/ui/Icon";
import { waLink } from "@/lib/utils";
import { toListProducts } from "@/lib/product-card";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ slug }, s] = await Promise.all([params, getSettings()]);
  const b = s.brands.find((x) => x.slug === slug);
  return b
    ? { title: `${b.name} Products Price in Pakistan`, description: `${b.tagline ? `${b.tagline}. ` : ""}Buy genuine ${b.name} products with official warranty from ${s.brand.name}, Karachi.` }
    : {};
}

export default async function BrandPage({ params, searchParams }: Props) {
  const [{ slug }, sp, settings, products, categories] = await Promise.all([params, searchParams, getSettings(), getProducts(), getCategories()]);
  const brand = settings.brands.find((b) => b.slug === slug);
  if (!brand) notFound();
  const items = productsOfBrand(products, brand);
  const tabs = categories
    .filter((c) => c.group === "main")
    .map((c) => ({ slug: c.slug, name: c.name, family: categoryFamily(c.slug, categories) }));
  const whatsapp = settings.contact.whatsapp;

  return (
    <div className="pb-8">
      <div className="border-b border-line bg-surface bg-brand-wash">
        <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <Breadcrumbs items={[{ label: "Brands", href: "/brands" }, { label: brand.name }]} />
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{brand.name}</h1>
            {brand.tagline && <p className="mt-2 max-w-xl text-ink-soft">{brand.tagline}</p>}
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand ring-1 ring-brand/15">
              <Icon name="shield" size={14} /> Genuine {brand.name} products · official warranty
            </p>
          </div>
          <span className="grid h-28 w-full shrink-0 place-items-center rounded-2xl border border-line bg-white px-6 shadow-sm sm:w-64">
            <BrandMark brand={brand} className="text-3xl sm:text-4xl" />
          </span>
        </div>
      </div>
      <div className="container-page py-8">
        {items.length ? (
          <ShopView products={toListProducts(items)} tabs={tabs} categoryNames={Object.fromEntries(categories.map((c) => [c.slug, c.name]))} initial={{ q: sp.q, category: sp.category, sort: sp.sort }} />
        ) : (
          <div className="rounded-2xl border border-dashed border-line px-4 py-16 text-center">
            <Icon name="award" size={40} className="mx-auto text-brand" />
            <p className="mt-3 font-semibold">{brand.name} products are available in store</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">The online range is being updated. Call or WhatsApp us for the latest {brand.name} models and prices.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {whatsapp && (
                <a href={waLink(whatsapp, `Hi, I want prices for ${brand.name} products.`)} target="_blank" rel="noopener noreferrer" className="btn-brand">
                  <Icon name="whatsapp" size={17} /> WhatsApp us
                </a>
              )}
              <Link href="/shop" className="btn-outline">
                Browse all products
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
