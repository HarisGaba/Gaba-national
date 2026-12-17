import type { Metadata } from "next";
import { categoryFamily, getCategories, getProducts } from "@/lib/content";
import { ShopView } from "@/components/shop/ShopView";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { toListProducts } from "@/lib/product-card";

export const metadata: Metadata = { title: "All Products" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [sp, products, categories] = await Promise.all([searchParams, getProducts(), getCategories()]);
  const tabs = categories
    .filter((c) => c.group === "main")
    .map((c) => ({ slug: c.slug, name: c.name, family: categoryFamily(c.slug, categories) }));
  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: "All Products" }]} />
      <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">All Products</h1>
      <p className="mt-1 text-sm text-muted">Solar panels, AC/DC fans, inverters, ACs and home appliances from Pakistan&apos;s top brands.</p>
      <div className="mt-6">
        <ShopView
          products={toListProducts(products)}
          tabs={tabs}
          categoryNames={Object.fromEntries(categories.map((c) => [c.slug, c.name]))}
          initial={{ q: sp.q, category: sp.category, sort: sp.sort, brand: sp.brand }}
        />
      </div>
    </div>
  );
}
