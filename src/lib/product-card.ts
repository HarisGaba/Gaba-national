import type { Product } from "@/types/catalog";

/**
 * A lighter copy of a product for lists (cards, rails, shop grids, quick view).
 * Lists can hold hundreds of products, and everything handed to a client component
 * is sent to the browser, so full descriptions and spec tables stay on the product page.
 */
export function toCardProduct(p: Product): Product {
  const description = p.description && p.description.length > 280 ? `${p.description.slice(0, 277).trimEnd()}…` : p.description;
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    model: p.model,
    vendor: p.vendor,
    productType: p.productType,
    categories: p.categories,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    images: p.images.slice(0, 3),
    description,
    specs: p.specs.slice(0, 6),
    swatches: p.swatches,
    options: p.options,
    variants: p.variants,
    tags: p.tags.slice(0, 8),
    available: p.available,
    stock: p.stock,
    overrides: p.overrides?.badge ? { badge: p.overrides.badge } : undefined,
    flags: p.flags,
    status: p.status,
    createdAt: p.createdAt,
  };
}

export const toCardProducts = (list: Product[]): Product[] => list.map(toCardProduct);

/** Even lighter, for long filterable lists (shop, brand and category pages). */
export const toListProducts = (list: Product[]): Product[] =>
  list.map((p) => ({ ...toCardProduct(p), description: null, specs: [], images: p.images.slice(0, 2), tags: p.tags.slice(0, 4) }));
