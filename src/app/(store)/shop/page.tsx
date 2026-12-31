import type { Metadata } from "next";
import { categoryFamily, getCategories, getProducts, getSettings } from "@/lib/content";
import { ShopView } from "@/components/shop/ShopView";
import { JsonLd } from "@/components/ui/JsonLd";
import { collectionJsonLd, pageMetadata, siteKeywords } from "@/lib/seo";
import { toCardProducts } from "@/lib/product-card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ q }, s, products, categories] = await Promise.all([searchParams, getSettings(), getProducts(), getCategories()]);
  return pageMetadata({
    title: "All Home Appliances: Prices in Pakistan",
    description: `Browse all ${products.length} Gaba National home appliances with prices in Pakistan: ACs, refrigerators, washing machines, water dispensers, ovens and blenders.`,
    path: "/shop",
    siteName: s.brand.name,
    keywords: siteKeywords(s.brand.name, categories),
    noindex: Boolean(q), // search result pages stay out of Google
  });
}

export default async function ShopPage({ searchParams }: Props) {
  const [sp, products, categories] = await Promise.all([searchParams, getProducts(), getCategories()]);
  const tabs = categories
    .filter((c) => c.group === "main")
    .map((c) => ({ slug: c.slug, name: c.name, family: categoryFamily(c.slug, categories) }));
  return (
    <div className="container-page py-8">
      <JsonLd data={collectionJsonLd("All Products", "/shop", products)} />
      <Breadcrumbs items={[{ label: "All Products" }]} />
      <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">All Products</h1>
      <p className="mt-1 text-sm text-muted">Browse the full Gaba National range.</p>
      <div className="mt-6">
        <ShopView
          products={toCardProducts(products)}
          tabs={tabs}
          categoryNames={Object.fromEntries(categories.map((c) => [c.slug, c.name]))}
          initial={{ q: sp.q, category: sp.category, sort: sp.sort }}
        />
      </div>
    </div>
  );
}
