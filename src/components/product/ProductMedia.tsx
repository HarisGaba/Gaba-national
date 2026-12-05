"use client";

import { useState } from "react";
import type { Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { useStore } from "@/components/cart/StoreProvider";
import { cn } from "@/lib/utils";

/**
 * Product image with a branded fallback. Products synced before images are
 * available (or with a broken URL) show the category glyph + model code.
 */
export function ProductMedia({
  product,
  index = 0,
  className,
  sizes = "md",
}: {
  product: Pick<Product, "images" | "title" | "model" | "categories">;
  index?: number;
  className?: string;
  sizes?: "sm" | "md" | "lg";
}) {
  const { categoryIcons } = useStore();
  const [failed, setFailed] = useState(false);
  const img = product.images[index];

  if (img && !failed) {
    return (
      <img
        src={img.src}
        alt={img.alt || product.title}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn("h-full w-full object-contain", className)}
      />
    );
  }

  const icon = product.categories.map((c) => categoryIcons[c]).find(Boolean) || "box";
  return (
    <div className={cn("flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-white to-surface text-ink/25", className)}>
      <Icon name={icon} size={sizes === "sm" ? 32 : sizes === "lg" ? 96 : 64} strokeWidth={1.1} />
      {product.model && sizes !== "sm" && (
        <span className="rounded bg-ink px-2 py-0.5 font-display text-[11px] font-bold tracking-wider text-white">{product.model}</span>
      )}
    </div>
  );
}
