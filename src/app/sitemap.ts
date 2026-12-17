import type { MetadataRoute } from "next";
import { store } from "@/lib/store";
import { absolute } from "@/lib/seo";

export const revalidate = 3600;

/** /sitemap.xml — every public page, built from the live store data. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, posts, pages, settings] = await Promise.all([store.list("products"), store.list("categories"), store.list("posts"), store.list("pages"), store.getSettings()]);
  const now = new Date();
  return [
    { url: absolute("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absolute("/shop"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absolute("/brands"), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    ...settings.brands.map((b) => ({ url: absolute(`/brands/${b.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...categories.map((c) => ({ url: absolute(`/collections/${c.slug}`), lastModified: now, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products
      .filter((p) => p.status !== "draft")
      .map((p) => ({
        url: absolute(`/products/${p.handle}`),
        lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
        changeFrequency: "weekly" as const,
        priority: p.available ? 0.7 : 0.4,
        images: p.images.slice(0, 3).map((i) => absolute(i.src)),
      })),
    { url: absolute("/blog"), lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    ...posts.filter((p) => p.status === "published" && !p.externalUrl).map((p) => ({ url: absolute(`/blog/${p.slug}`), lastModified: new Date(p.publishedAt), changeFrequency: "monthly" as const, priority: 0.5 })),
    ...pages.filter((p) => p.status === "published").map((p) => ({ url: absolute(`/policies/${p.slug}`), lastModified: new Date(p.updatedAt), changeFrequency: "monthly" as const, priority: 0.3 })),
    { url: absolute("/about"), lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: absolute("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];
}
