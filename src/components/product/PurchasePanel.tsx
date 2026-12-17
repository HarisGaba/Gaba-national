"use client";

import { useState } from "react";
import type { Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { useStore } from "@/components/cart/StoreProvider";
import { Price } from "./Price";
import { cn, colorFor, telLink, waLink } from "@/lib/utils";

/** Swatch/variant choice, quantity and add-to-cart. Used by the product page and quick view. */
export function PurchasePanel({ product }: { product: Product }) {
  const { add, openCart, whatsapp, phone } = useStore();
  const [swatch, setSwatch] = useState<string | null>(product.swatches[0]?.name ?? null);
  const [variantId, setVariantId] = useState<string | null>(
    product.variants.find((v) => v.available)?.id ?? product.variants[0]?.id ?? null,
  );
  const [qty, setQty] = useState(1);
  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  const price = variant?.price ?? product.price;
  const compareAt = variant ? variant.compareAtPrice : product.compareAtPrice;
  const available = variant ? variant.available : product.available;

  return (
    <div className="space-y-5">
      <Price price={price} compareAtPrice={compareAt} size="lg" />

      {product.swatches.length > 0 && (
        <div>
          <p className="field-label">
            Colour: <span className="font-normal normal-case tracking-normal text-ink">{swatch}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {product.swatches.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => setSwatch(s.name)}
                title={s.name}
                aria-pressed={swatch === s.name}
                className={cn("h-8 w-8 rounded-full border-2 p-0.5 transition", swatch === s.name ? "border-ink" : "border-transparent hover:border-line")}
              >
                <span className="block h-full w-full rounded-full border border-black/10" style={{ background: s.hex }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {product.variants.length > 1 && (
        <div>
          <p className="field-label">{product.options[0]?.name || "Option"}</p>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={!v.available}
                onClick={() => setVariantId(v.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition disabled:opacity-40 disabled:line-through",
                  v.id === variantId ? "border-ink bg-ink text-white" : "border-line hover:border-ink",
                )}
              >
                {colorFor(v.title) && <span className="h-4 w-4 rounded-full border border-black/15" style={{ background: colorFor(v.title)! }} />}
                {v.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {available && !(price > 0) && (whatsapp || phone) ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink-soft">Get today&apos;s best price and availability from our team.</p>
          {(whatsapp || phone) && (
            <a
              href={waLink((whatsapp || phone)!, `Assalam o Alaikum, please share the price of ${product.title}${product.model ? ` (${product.model})` : ""}${variant && product.variants.length > 1 ? ` – ${variant.title}` : ""}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#25d366] font-bold uppercase tracking-wide text-white transition hover:bg-[#1ebe5a]"
            >
              <Icon name="whatsapp" size={18} /> Ask for price on WhatsApp
            </a>
          )}
          {phone && (
            <a href={telLink(phone)} className="btn-dark h-11 w-full uppercase tracking-wide">
              <Icon name="phone" size={16} /> Call {phone}
            </a>
          )}
        </div>
      ) : (
      <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-md border border-line">
          <button type="button" className="grid h-11 w-10 place-items-center hover:text-brand" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
            <Icon name="minus" size={16} />
          </button>
          <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{qty}</span>
          <button type="button" className="grid h-11 w-10 place-items-center hover:text-brand" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Increase quantity">
            <Icon name="plus" size={16} />
          </button>
        </div>
        <button
          type="button"
          disabled={!available}
          onClick={() => add(product, { variant, swatch, quantity: qty })}
          className="btn-brand h-11 flex-1 uppercase tracking-wide"
        >
          <Icon name="cart" size={17} /> {available ? "Add to cart" : "Sold out"}
        </button>
      </div>
      {available && (
        <button
          type="button"
          onClick={() => {
            add(product, { variant, swatch, quantity: qty });
            openCart();
          }}
          className="btn-dark h-11 w-full uppercase tracking-wide"
        >
          Buy it now
        </button>
      )}
      </>
      )}
    </div>
  );
}
