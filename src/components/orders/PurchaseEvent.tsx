"use client";

import { useEffect } from "react";
import { pixel } from "@/lib/track-client";

/** Meta Pixel Purchase, sent once per order (reloading the receipt won't double-count). */
export function PurchaseEvent({ orderNumber, value, contents }: { orderNumber: string; value: number; contents: { id: string; quantity: number; item_price: number }[] }) {
  useEffect(() => {
    const key = `gn_px_purchase_${orderNumber}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      /* storage blocked: still send once for this page view */
    }
    const t = setTimeout(() => {
      pixel(
        "Purchase",
        {
          value,
          currency: "PKR",
          content_type: "product",
          content_ids: contents.map((c) => c.id),
          contents,
          num_items: contents.reduce((n, c) => n + c.quantity, 0),
          order_id: orderNumber,
        },
        orderNumber,
      );
      try {
        localStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
    }, 800);
    return () => clearTimeout(t);
  }, [orderNumber, value, contents]);
  return null;
}
