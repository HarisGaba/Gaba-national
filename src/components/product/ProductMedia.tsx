"use client";

import { useState } from "react";
import type { Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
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
  priority = false,
}: {
  product: Pick<Product, "images" | "title" | "model" | "categories">;
  index?: number;
  className?: string;
  sizes?: "sm" | "md" | "lg";
  /** Load first: the main picture of a product page */
  priority?: boolean;
}) {
  const { categoryIcons } = useStore();
  const [failed, setFailed] = useState(false);
  const img = product.images[index];

  if (img && !failed) {
    return (
      <SmartImage
        src={img.src}
        alt={img.alt || product.title}
        sizes={sizes === "lg" ? "(max-width: 1023px) 92vw, 600px" : sizes === "sm" ? "80px" : "(max-width: 639px) 45vw, (max-width: 1023px) 30vw, 220px"}
        width={img.width || 800}
        height={img.height || 800}
        priority={priority}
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
