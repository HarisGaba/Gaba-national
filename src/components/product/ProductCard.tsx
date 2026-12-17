"use client";

import Link from "next/link";
import type { Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { useStore } from "@/components/cart/StoreProvider";
import { ProductMedia } from "./ProductMedia";
import { Price } from "./Price";
import { cn, colorFor, discountPercent, waLink } from "@/lib/utils";

/** Clean white product card in the blue/white brand style. Fits 2-up on a 360px phone. */
export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const { add, openQuickView, whatsapp, phone } = useStore();
  const contactNumber = whatsapp || phone;
  const off = discountPercent(product.price, product.compareAtPrice);
  const needsChoice = product.swatches.length > 1 || product.variants.length > 1;
  // Admin-defined swatches win; otherwise show colour variants as dots.
  const dots =
    product.swatches.length > 0
      ? product.swatches
      : product.variants.map((v) => ({ name: v.title, hex: colorFor(v.title) ?? "" })).filter((d) => d.hex);

  return (
    <article className={cn("group relative flex min-w-0 flex-col rounded-2xl border border-line bg-white p-2.5 text-center transition duration-300 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-[0_18px_40px_-22px_rgba(31,60,153,0.5)] sm:p-3", className)}>
      <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col items-start gap-1 sm:left-3 sm:top-3">
        {product.overrides?.badge && <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold uppercase leading-4 text-white">{product.overrides.badge}</span>}
        {off !== null && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase leading-4 text-white">Sale {off}%</span>}
        {product.flags.newArrival && <span className="rounded-full bg-sky px-2 py-0.5 text-[10px] font-bold uppercase leading-4 text-white">New</span>}
        {!product.available && <span className="rounded-full bg-zinc-500 px-2 py-0.5 text-[10px] font-bold uppercase leading-4 text-white">Sold out</span>}
      </div>

      <div className="relative aspect-square overflow-hidden rounded-xl bg-gradient-to-b from-white to-surface">
        <Link href={`/products/${product.handle}`} aria-label={product.title} className={cn("block h-full w-full p-2 transition-transform duration-300 group-hover:scale-[1.04]", !product.available && "opacity-60")}>
          <ProductMedia product={product} />
        </Link>
        <button
          type="button"
          onClick={() => openQuickView(product)}
          className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full border border-line bg-white/95 text-ink shadow-sm transition hover:bg-brand hover:text-white sm:right-2 sm:top-2 sm:h-9 sm:w-9 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          aria-label={`Quick view ${product.title}`}
        >
          <Icon name="eye" size={16} />
        </button>
      </div>

      <div className="mt-2.5 flex flex-1 flex-col items-center">
        {(product.vendor || product.model) && (
          <p className="max-w-full truncate text-[10px] font-bold uppercase tracking-wider sm:text-[11px]">
            {product.vendor && <span className="text-brand">{product.vendor}</span>}
            {product.vendor && product.model && <span className="text-muted"> · </span>}
            {product.model && <span className="font-semibold text-muted">{product.model}</span>}
          </p>
        )}
        <h3 className="mt-0.5 line-clamp-2 min-h-[36px] max-w-full break-words text-[12.5px] leading-[18px] text-ink sm:text-[13px]">
          <Link href={`/products/${product.handle}`} className="hover:text-brand">
            {product.title}
          </Link>
        </h3>
        {dots.length > 0 && (
          <div className="mt-1.5 flex justify-center gap-1.5" aria-label="Available colours">
            {dots.slice(0, 5).map((s) => (
              <span key={s.name} title={s.name} className="h-3.5 w-3.5 rounded-full border border-black/15" style={{ background: s.hex }} />
            ))}
          </div>
        )}
        <Price price={product.price} compareAtPrice={product.compareAtPrice} size="sm" className="mt-1.5 justify-center" />
        <span className="flex-1" aria-hidden="true" />
        {product.available && !(product.price > 0) && contactNumber ? (
          <a
            href={waLink(contactNumber, `Assalam o Alaikum, please share the price of ${product.title}${product.model ? ` (${product.model})` : ""}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#25d366]/10 px-2 text-[11px] font-bold uppercase tracking-wide text-[#128c4a] transition hover:bg-[#25d366] hover:text-white"
          >
            <Icon name="whatsapp" size={14} className="hidden shrink-0 sm:block" />
            <span className="truncate">Ask price</span>
          </a>
        ) : (
        <button
          type="button"
          disabled={!product.available}
          onClick={() => (needsChoice ? openQuickView(product) : add(product))}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-brand-soft px-2 text-[11px] font-bold uppercase tracking-wide text-brand transition hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted disabled:hover:bg-surface"
        >
          <Icon name="cart" size={14} className="hidden shrink-0 sm:block" />
          <span className="truncate">{product.available ? (needsChoice ? "Select options" : "Add to cart") : "Sold out"}</span>
        </button>
        )}
      </div>
    </article>
  );
}
