import "server-only";
import { cache } from "react";
import { store } from "@/lib/store";
import type { Category, PageKey, Product } from "@/types/catalog";

/* Read helpers for storefront pages. Drafts are filtered out here. */

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

export const getSettings = cache(() => store.getSettings());

export const getCategories = cache(async () => (await store.list("categories")).sort(byOrder));

export const getProducts = cache(async () => (await store.list("products")).filter((p) => p.status !== "draft"));

export const getHeroSlides = cache(async () => (await store.list("hero")).filter((s) => s.status === "active").sort(byOrder));

export const getPosts = cache(async () => (await store.list("posts")).filter((p) => p.status === "published").sort(byOrder));

/** Every section of a page/template, hidden ones included (in order). */
export const getAllSections = cache(async (page: PageKey) => (await store.list("sections")).filter((s) => s.page === page).sort(byOrder));

/** The visible sections of a page/template. */
export const getSections = cache(async (page: PageKey) => (await getAllSections(page)).filter((s) => s.enabled));

export const getTestimonials = cache(async () => (await store.list("testimonials")).filter((t) => t.status === "published").sort(byOrder));

export const getFaqs = cache(async () => (await store.list("faqs")).filter((f) => f.status === "published").sort(byOrder));

export async function getProduct(handle: string) {
  return (await getProducts()).find((p) => p.handle === handle) ?? null;
}

export async function getCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

/** Slugs of a category and its sub categories. */
export function categoryFamily(slug: string, categories: Category[]): string[] {
  return [slug, ...categories.filter((c) => c.parent === slug).map((c) => c.slug)];
}

export function inCategory(products: Product[], slug: string, categories: Category[]): Product[] {
  const family = new Set(categoryFamily(slug, categories));
  return products.filter((p) => p.categories.some((c) => family.has(c)));
}

export async function getLayoutData() {
  const [settings, categories, products] = await Promise.all([getSettings(), getCategories(), getProducts()]);
  return { settings, categories, products };
}

export const getStaticPages = cache(async () => (await store.list("pages")).filter((p) => p.status === "published").sort(byOrder));

export async function getStaticPage(slug: string) {
  return (await getStaticPages()).find((p) => p.slug === slug) ?? null;
}
