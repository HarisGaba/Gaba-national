"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Product } from "@/types/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

/** Card widths: 2 per row on phones → 6 on wide desktops (gap 12px, 16px from sm). */
const ITEM_BASIS =
  "basis-[calc((100%-12px)/2)] sm:basis-[calc((100%-32px)/3)] md:basis-[calc((100%-48px)/4)] lg:basis-[calc((100%-64px)/5)] xl:basis-[calc((100%-80px)/6)]";

export function ProductGrid({ products, columns = 6 }: { products: Product[]; columns?: 4 | 5 | 6 }) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4",
        columns === 6 && "lg:grid-cols-5 xl:grid-cols-6",
        columns === 5 && "lg:grid-cols-5",
        columns === 4 && "lg:grid-cols-4",
      )}
    >
      {products.map((p) => (
        <li key={p.id} className="flex min-w-0">
          <ProductCard product={p} className="w-full" />
        </li>
      ))}
    </ul>
  );
}

/** Anex-style carousel row: swipeable on touch, prev/next + "View all" centered underneath. */
export function ProductRail({ products, viewAllHref }: { products: Product[]; viewAllHref?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth, behavior: "smooth" });
  const scrollable = !(edges.start && edges.end);

  return (
    <div>
      <ul ref={ref} onScroll={update} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1 sm:gap-4">
        {products.map((p) => (
          <li key={p.id} className={cn("flex min-w-0 shrink-0 snap-start", ITEM_BASIS)}>
            <ProductCard product={p} className="w-full" />
          </li>
        ))}
      </ul>
      {(scrollable || viewAllHref) && (
        <div className="mt-5 flex items-center justify-center gap-3">
          {scrollable && (
            <button
              onClick={() => scroll(-1)}
              disabled={edges.start}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white transition hover:border-ink hover:bg-ink hover:text-white disabled:pointer-events-none disabled:opacity-35"
              aria-label="Previous products"
            >
              <Icon name="chevron-left" size={18} />
            </button>
          )}
          {viewAllHref && (
            <Link href={viewAllHref} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink px-5 text-xs font-bold uppercase tracking-wider transition hover:bg-ink hover:text-white">
              View all <Icon name="arrow" size={14} />
            </Link>
          )}
          {scrollable && (
            <button
              onClick={() => scroll(1)}
              disabled={edges.end}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white transition hover:border-ink hover:bg-ink hover:text-white disabled:pointer-events-none disabled:opacity-35"
              aria-label="Next products"
            >
              <Icon name="chevron-right" size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Products with category tabs. */
export function TabbedProducts({ products, tabs }: { products: Product[]; tabs: { slug: string; name: string }[] }) {
  const [active, setActive] = useState("all");
  const usable = tabs.filter((t) => products.some((p) => p.categories.includes(t.slug)));
  const shown = active === "all" ? products : products.filter((p) => p.categories.includes(active));
  return (
    <div>
      {usable.length > 1 && (
        <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:justify-center sm:px-0" role="tablist">
          {[{ slug: "all", name: "All" }, ...usable].map((t) => (
            <button
              key={t.slug}
              role="tab"
              aria-selected={active === t.slug}
              onClick={() => setActive(t.slug)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition",
                active === t.slug ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <ProductGrid products={shown} />
    </div>
  );
}
