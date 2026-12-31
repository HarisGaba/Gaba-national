"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { formatPrice } from "@/lib/utils";
import { useEscape, useScrollLock, useStore } from "./StoreProvider";

export function CartDrawer() {
  const { lines, subtotal, count, cartOpen, closeCart, setQuantity, remove, phone } = useStore();
  useScrollLock(cartOpen);
  useEscape(closeCart, cartOpen);
  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={closeCart} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[420px] animate-slide-in flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-bold">
            Your cart <span className="text-muted">({count})</span>
          </h2>
          <button onClick={closeCart} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface" aria-label="Close cart">
            <Icon name="close" size={20} />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-surface text-muted">
              <Icon name="cart" size={28} />
            </div>
            <p className="text-ink-soft">Your cart is empty.</p>
            <Link href="/shop" onClick={closeCart} className="btn-brand">
              Start shopping
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-3 py-4">
                  <Link href={`/products/${l.handle}`} onClick={closeCart} className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-surface p-1">
                    {l.image ? (
                      <SmartImage src={l.image} alt={l.title} sizes="80px" width={160} height={160} className="h-full w-full object-contain" />
                    ) : (
                      <span className="px-1 text-center font-display text-[10px] font-bold leading-tight text-ink-soft">{l.model || "GNE"}</span>
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${l.handle}`} onClick={closeCart} className="line-clamp-2 text-sm font-medium hover:text-brand">
                      {l.title}
                    </Link>
                    {l.variantTitle && <p className="text-xs text-muted">{l.variantTitle}</p>}
                    <p className="mt-1 text-sm font-bold text-brand">{formatPrice(l.price)}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-md border border-line">
                        <button className="grid h-8 w-8 place-items-center hover:text-brand" onClick={() => setQuantity(l.key, l.quantity - 1)} aria-label="Decrease quantity">
                          <Icon name="minus" size={14} />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold">{l.quantity}</span>
                        <button className="grid h-8 w-8 place-items-center hover:text-brand" onClick={() => setQuantity(l.key, l.quantity + 1)} aria-label="Increase quantity">
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                      <button onClick={() => remove(l.key)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-brand" aria-label={`Remove ${l.title}`}>
                        <Icon name="trash" size={15} /> Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="space-y-3 border-t border-line bg-surface/60 px-5 py-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-soft">Subtotal</span>
                <span className="text-lg font-bold">{formatPrice(subtotal)}</span>
              </div>
              <p className="text-xs text-muted">Delivery charges and coupons are applied at checkout.</p>
              <Link href="/checkout" onClick={closeCart} className="btn-brand h-12 w-full uppercase tracking-wide">
                Checkout
              </Link>
              {phone && (
                <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="flex items-center justify-center gap-1.5 text-xs text-muted hover:text-ink">
                  <Icon name="phone" size={14} /> Prefer to order by phone? {phone}
                </a>
              )}
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
