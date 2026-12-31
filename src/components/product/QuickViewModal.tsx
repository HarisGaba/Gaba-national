"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { useEscape, useScrollLock, useStore } from "@/components/cart/StoreProvider";
import { ProductMedia } from "./ProductMedia";
import { PurchasePanel } from "./PurchasePanel";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/catalog";

export function QuickViewModal() {
  const { quickView: product, closeQuickView } = useStore();
  useScrollLock(Boolean(product));
  useEscape(closeQuickView, Boolean(product));
  if (!product) return null;
  return <QuickViewBody key={product.id} product={product} close={closeQuickView} />;
}

function QuickViewBody({ product, close: closeQuickView }: { product: Product; close: () => void }) {
  const [imageIndex, setImageIndex] = useState(0);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={product.title}>
      <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={closeQuickView} />
      <div className="relative max-h-[92vh] w-full max-w-4xl animate-fade-in overflow-y-auto rounded-t-2xl bg-white sm:rounded-2xl">
        <button onClick={closeQuickView} className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-surface hover:bg-line" aria-label="Close">
          <Icon name="close" size={18} />
        </button>
        <div className="grid gap-6 p-5 sm:p-8 md:grid-cols-2">
          <div>
            <div className="aspect-square rounded-xl border border-line p-4">
              <ProductMedia key={`${product.id}-${imageIndex}`} product={product} index={imageIndex} sizes="lg" />
            </div>
            {product.images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
                {product.images.map((img, i) => (
                  <button
                    key={img.src}
                    onClick={() => setImageIndex(i)}
                    className={cn("h-16 w-16 shrink-0 rounded-md border p-1", i === imageIndex ? "border-ink" : "border-line")}
                  >
                    <SmartImage src={img.src} alt={`${product.title}, view ${i + 1}`} sizes="64px" width={160} height={160} className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col">
            {product.model && <p className="text-xs font-bold uppercase tracking-widest text-brand">{product.model}</p>}
            <h2 className="mt-1 font-display text-xl font-bold leading-snug sm:text-2xl">{product.title}</h2>
            {product.description && <p className="mt-3 line-clamp-4 text-sm leading-6 text-ink-soft">{product.description}</p>}
            {product.specs.length > 0 && (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {product.specs.slice(0, 6).map((s) => (
                  <div key={s.label} className="contents">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-5">
              <PurchasePanel key={product.id} product={product} />
            </div>
            <Link href={`/products/${product.handle}`} onClick={closeQuickView} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink hover:text-brand">
              View full details <Icon name="arrow" size={15} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
