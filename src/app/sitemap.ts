import type { MetadataRoute } from "next";
import { getCategories, getPosts, getProducts, getStaticPages, inCategory } from "@/lib/content";
import { absolute } from "@/lib/seo";

export const revalidate = 3600;

/** /sitemap.xml — every public page, built from the live store data. Dates are real edit dates, so Google can trust them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, posts, pages] = await Promise.all([getProducts(), getCategories(), getPosts(), getStaticPages()]);
  const latest = (dates: (string | null | undefined)[]) => {
    const times = dates.map((d) => Date.parse(d ?? "")).filter((t) => !Number.isNaN(t));
    return times.length ? new Date(Math.max(...times)) : undefined;
  };
  const catalogDate = latest(products.map((p) => p.updatedAt));
  const listedPosts = posts.filter((p) => !p.externalUrl);
  return [
    { url: absolute("/"), lastModified: catalogDate, changeFrequency: "daily", priority: 1 },
    { url: absolute("/shop"), lastModified: catalogDate, changeFrequency: "daily", priority: 0.8 },
    ...categories
      .map((c) => ({ c, items: inCategory(products, c.slug, categories) }))
      .filter(({ items }) => items.length > 0) // empty categories are noindex
      .map(({ c, items }) => ({ url: absolute(`/collections/${c.slug}`), lastModified: latest(items.map((p) => p.updatedAt)), changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: absolute(`/products/${p.handle}`),
      lastModified: latest([p.updatedAt]),
      changeFrequency: "weekly" as const,
      priority: p.available ? 0.7 : 0.4,
      images: p.images.slice(0, 3).map((i) => absolute(i.src)),
    })),
    { url: absolute("/blog"), lastModified: latest(listedPosts.map((p) => p.publishedAt)), changeFrequency: "weekly", priority: 0.5 },
    ...listedPosts.map((p) => ({ url: absolute(`/blog/${p.slug}`), lastModified: latest([p.publishedAt]), changeFrequency: "monthly" as const, priority: 0.5 })),
    ...pages.map((p) => ({ url: absolute(`/policies/${p.slug}`), lastModified: latest([p.updatedAt]), changeFrequency: "monthly" as const, priority: 0.3 })),
    { url: absolute("/about"), changeFrequency: "monthly", priority: 0.4 },
    { url: absolute("/contact"), changeFrequency: "monthly", priority: 0.3 },
  ];
}
