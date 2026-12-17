"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/types/catalog";
import { ProductGrid } from "@/components/home/ProductCollections";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export type SortKey = "featured" | "price-asc" | "price-desc" | "newest" | "name";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "newest", label: "Newest" },
  { key: "name", label: "Name A–Z" },
];

interface Tab {
  slug: string;
  name: string;
  /** Slugs a product may carry to count as in this tab (category + children) */
  family: string[];
}

function score(p: Product) {
  return (p.flags.bestSeller ? 4 : 0) + (p.flags.featured ? 2 : 0) + (p.flags.newArrival ? 1 : 0);
}

export function ShopView({
  products,
  tabs,
  categoryNames,
  initial,
}: {
  products: Product[];
  tabs: Tab[];
  categoryNames: Record<string, string>;
  initial: { q?: string; category?: string; sort?: string; brand?: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(initial.q ?? "");
  const [tab, setTab] = useState(tabs.some((t) => t.slug === initial.category) ? initial.category! : "all");
  const [sort, setSort] = useState<SortKey>(SORTS.some((s) => s.key === initial.sort) ? (initial.sort as SortKey) : "featured");
  const [inStock, setInStock] = useState(false);
  // Brands present in this list, most products first.
  const brandOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) if (p.vendor.trim()) counts.set(p.vendor.trim(), (counts.get(p.vendor.trim()) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
  }, [products]);
  const [brand, setBrand] = useState(brandOptions.find((b) => b.toLowerCase() === initial.brand?.toLowerCase()) ?? "");

  // Keep the URL shareable without adding history entries.
  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (tab !== "all") params.set("category", tab);
    if (sort !== "featured") params.set("sort", sort);
    if (brand) params.set("brand", brand);
    const qs = params.toString();
    const t = setTimeout(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }), 250);
    return () => clearTimeout(t);
  }, [q, tab, sort, brand, pathname, router]);

  const searched = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = brand ? products.filter((p) => p.vendor.trim().toLowerCase() === brand.toLowerCase()) : products;
    if (!terms.length) return list;
    return list.filter((p) => {
      const hay = `${p.title} ${p.vendor} ${p.model ?? ""} ${p.categories.map((c) => categoryNames[c] ?? c).join(" ")} ${p.tags.join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [products, q, brand, categoryNames]);

  const counts = useMemo(
    () => Object.fromEntries(tabs.map((t) => [t.slug, searched.filter((p) => p.categories.some((c) => t.family.includes(c))).length])),
    [tabs, searched],
  );

  const results = useMemo(() => {
    const family = tabs.find((t) => t.slug === tab)?.family;
    let list = family ? searched.filter((p) => p.categories.some((c) => family.includes(c))) : searched;
    if (inStock) list = list.filter((p) => p.available);
    const sorted = [...list];
    switch (sort) {
      case "price-asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "newest":
        sorted.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
        break;
      case "name":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        sorted.sort((a, b) => score(b) - score(a));
    }
    return sorted;
  }, [searched, tab, tabs, sort, inStock]);

  const visibleTabs = tabs.filter((t) => counts[t.slug] > 0 || t.slug === tab);

  // Show the list in pages so big categories stay fast on phones.
  const PAGE = 48;
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [q, tab, sort, brand, inStock]);
  const shown = results.slice(0, limit);

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex h-11 items-center rounded-md md:flex-1 border border-line bg-white px-3 focus-within:border-ink">
          <Icon name="search" size={18} className="text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by name, brand, model or category"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
            aria-label="Filter products"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Clear search" className="text-muted hover:text-ink">
              <Icon name="close" size={16} />
            </button>
          )}
        </label>
        <div className="flex flex-wrap items-center gap-3">
          {brandOptions.length > 1 && (
            <label className="flex h-11 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm">
              <span className="text-muted">Brand</span>
              <select value={brand} onChange={(e) => setBrand(e.target.value)} className="max-w-36 bg-transparent font-semibold outline-none" aria-label="Filter by brand">
                <option value="">All brands</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex cursor-pointer select-none items-center gap-2 text-sm">
            <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            In stock only
          </label>
          <label className="flex h-11 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm">
            <span className="text-muted">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="bg-transparent font-semibold outline-none" aria-label="Sort products">
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {visibleTabs.length > 0 && (
        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Categories">
          {[{ slug: "all", name: "All", family: [] as string[] }, ...visibleTabs].map((t) => (
            <button
              key={t.slug}
              role="tab"
              aria-selected={tab === t.slug}
              onClick={() => setTab(t.slug)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition",
                tab === t.slug ? "border-brand bg-brand text-white shadow-sm" : "border-line bg-white hover:border-brand hover:text-brand",
              )}
            >
              {t.name} <span className={cn("ml-1 text-xs", tab === t.slug ? "text-white/80" : "text-muted")}>{t.slug === "all" ? searched.length : counts[t.slug]}</span>
            </button>
          ))}
        </div>
      )}

      <p className="mb-4 mt-5 text-sm text-muted" aria-live="polite">
        {results.length} {results.length === 1 ? "product" : "products"}
        {q.trim() && <> for “{q.trim()}”</>}
      </p>

      {results.length ? (
        <>
          <ProductGrid products={shown} columns={4} />
          {results.length > shown.length && (
            <div className="mt-8 flex flex-col items-center gap-2">
              <p className="text-sm text-muted">
                Showing {shown.length} of {results.length}
              </p>
              <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="btn-outline min-w-48">
                Show more products
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-line py-16 text-center">
          <p className="font-semibold">No products found</p>
          <p className="mt-1 text-sm text-muted">Try a different model number or clear the filters.</p>
          <button
            onClick={() => {
              setQ("");
              setTab("all");
              setBrand("");
              setInStock(false);
            }}
            className="btn-outline mt-4"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
