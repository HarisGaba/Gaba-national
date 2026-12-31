"use client";

import { useState } from "react";
import type { Product } from "@/types/catalog";
import { ProductMedia } from "./ProductMedia";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn } from "@/lib/utils";

export function ProductGallery({ product }: { product: Product }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-white p-6">
        <ProductMedia key={i} product={product} index={i} sizes="lg" priority={i === 0} />
      </div>
      {product.images.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {product.images.map((img, idx) => (
            <button
              key={img.src}
              onClick={() => setI(idx)}
              aria-label={`Show image ${idx + 1}`}
              className={cn("h-20 w-20 shrink-0 rounded-lg border bg-white p-1.5 transition", idx === i ? "border-ink" : "border-line hover:border-muted")}
            >
              <SmartImage src={img.src} alt={`${product.title}, view ${idx + 1}`} sizes="80px" width={160} height={160} className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
