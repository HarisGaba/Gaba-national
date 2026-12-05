"use client";

import { useEffect } from "react";
import { pixel } from "@/lib/track-client";

/** Fires the Meta Pixel ViewContent event once per product page view. */
export function ViewContent({ id, name, price, category }: { id: string; name: string; price: number; category?: string }) {
  useEffect(() => {
    // Give the pixel script a moment to initialise on a fresh page load.
    const t = setTimeout(() => pixel("ViewContent", { content_ids: [id], content_name: name, content_type: "product", content_category: category, value: price, currency: "PKR" }), 600);
    return () => clearTimeout(t);
  }, [id, name, price, category]);
  return null;
}
