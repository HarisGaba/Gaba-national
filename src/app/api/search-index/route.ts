import { getLayoutData } from "@/lib/content";
import type { SearchItem } from "@/components/layout/Header";

// The header search loads this once, when a shopper first uses the search box,
// instead of every page carrying the whole catalogue.
export const revalidate = 60;

export async function GET() {
  const { categories, products } = await getLayoutData();
  const names = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const items: SearchItem[] = products.map((p) => ({
    handle: p.handle,
    title: p.title,
    model: p.model,
    brand: p.vendor,
    price: p.price,
    image: p.images[0]?.src ?? null,
    categoryNames: p.categories.map((c) => names[c]).filter(Boolean),
  }));
  return Response.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=600" } });
}
