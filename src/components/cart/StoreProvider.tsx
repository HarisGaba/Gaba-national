"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cartId, collect, contentId, pixel } from "@/lib/track-client";
import type { CartLine, Product, ProductVariant } from "@/types/catalog";

interface StoreContextValue {
  lines: CartLine[];
  /** false until the saved cart has been read from localStorage */
  hydrated: boolean;
  count: number;
  subtotal: number;
  add: (product: Product, opts?: { variant?: ProductVariant | null; swatch?: string | null; quantity?: number }) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  quickView: Product | null;
  openQuickView: (p: Product) => void;
  closeQuickView: () => void;
  categoryIcons: Record<string, string>;
  phone?: string;
  /** WhatsApp number used by "Ask for price" buttons */
  whatsapp?: string;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const STORAGE_KEY = "gn_cart_v1";

export function StoreProvider({
  children,
  categoryIcons,
  phone,
  whatsapp,
}: {
  children: React.ReactNode;
  categoryIcons: Record<string, string>;
  phone?: string;
  whatsapp?: string;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setLines(saved);
    } catch {
      /* ignore corrupt storage */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, hydrated]);

  // Abandoned-cart tracking: send a cart snapshot ~1.5 s after the cart stops changing.
  const lastSnapshot = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const snapshot = JSON.stringify(lines.map((l) => [l.productId, l.variantId, l.quantity]));
    if (lastSnapshot.current === null) {
      lastSnapshot.current = snapshot; // the cart restored on page load isn't a change
      return;
    }
    if (snapshot === lastSnapshot.current) return;
    const t = setTimeout(() => {
      lastSnapshot.current = snapshot;
      collect({
        type: "cart",
        cartId: cartId(),
        items: lines.map((l) => ({ productId: l.productId, title: l.title, model: l.model, quantity: l.quantity, price: l.price })),
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [lines, hydrated]);

  const add: StoreContextValue["add"] = useCallback((product, opts = {}) => {
    const variant = opts.variant ?? (product.variants.length === 1 ? product.variants[0] : null);
    const variantTitle = opts.swatch || (variant && variant.title !== "Default Title" ? variant.title : null);
    const key = `${product.id}:${variant?.id ?? ""}:${opts.swatch ?? ""}`;
    const quantity = Math.max(1, opts.quantity ?? 1);
    const price = variant?.price ?? product.price;
    pixel("AddToCart", {
      content_ids: [contentId({ model: product.model, id: product.id })],
      content_name: product.title,
      content_type: "product",
      contents: [{ id: contentId({ model: product.model, id: product.id }), quantity, item_price: price }],
      value: price * quantity,
      currency: "PKR",
    });
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, l.quantity + quantity) } : l));
      return [
        ...prev,
        {
          key,
          productId: product.id,
          handle: product.handle,
          variantId: variant?.id ?? null,
          title: product.title,
          model: product.model,
          variantTitle,
          option: opts.swatch ?? null,
          price: variant?.price ?? product.price,
          image: variant?.imageSrc || product.images[0]?.src || null,
          quantity,
        },
      ];
    });
    setQuickView(null);
    setCartOpen(true);
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((prev) =>
      quantity <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, quantity) } : l)),
    );
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      lines,
      hydrated,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((n, l) => n + l.quantity * l.price, 0),
      add,
      setQuantity,
      remove: (key) => setLines((prev) => prev.filter((l) => l.key !== key)),
      clear: () => setLines([]),
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      quickView,
      openQuickView: setQuickView,
      closeQuickView: () => setQuickView(null),
      categoryIcons,
      phone,
      whatsapp,
    }),
    [lines, hydrated, add, setQuantity, cartOpen, quickView, categoryIcons, phone, whatsapp],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

/** Lock page scroll while a drawer/modal is open. */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}

export function useEscape(onEscape: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => e.key === "Escape" && onEscape();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onEscape, active]);
}
