"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/components/cart/StoreProvider";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn, formatPrice } from "@/lib/utils";
import { cartId, collect, contentId, pixel, resetCartId } from "@/lib/track-client";
import type { PaymentMethod } from "@/types/catalog";

interface Quote {
  lines: { productId: string; title: string; model: string | null; variantTitle: string | null; image: string | null; unitPrice: number; quantity: number; lineTotal: number }[];
  problems: string[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  couponMessage: string | null;
  shipping: number;
  total: number;
}

const CUSTOMER_KEY = "gn_checkout_customer";

export function CheckoutForm({ methods, hasCoupons }: { methods: { id: PaymentMethod; label: string; instructions: string }[]; hasCoupons: boolean }) {
  const router = useRouter();
  const { lines, hydrated, clear } = useStore();
  const [customer, setCustomer] = useState({ name: "", phone: "", email: "", address: "", city: "", notes: "" });
  const [payment, setPayment] = useState<PaymentMethod>(methods[0]?.id ?? "cod");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const startedAt = useRef(Date.now());
  const initiated = useRef(false);

  // Remember contact details on this device for next time.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
      if (saved) setCustomer((c) => ({ ...c, ...saved, notes: "" }));
    } catch {
      /* ignore */
    }
  }, []);

  const items = useMemo(() => lines.map((l) => ({ productId: l.productId, variantId: l.variantId, option: l.option ?? null, quantity: l.quantity })), [lines]);

  useEffect(() => {
    if (!hydrated || !items.length) return;
    const ctrl = new AbortController();
    fetch("/api/checkout/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, couponCode: coupon }), signal: ctrl.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Couldn't calculate your total");
        setQuote(data);
        setQuoteError("");
      })
      .catch((e) => e.name !== "AbortError" && setQuoteError(e.message));
    return () => ctrl.abort();
  }, [items, coupon, hydrated]);

  // Meta Pixel: InitiateCheckout once the cart has been priced.
  useEffect(() => {
    if (!quote || initiated.current || !quote.lines.length) return;
    initiated.current = true;
    pixel("InitiateCheckout", {
      content_ids: quote.lines.map((l) => contentId(l)),
      contents: quote.lines.map((l) => ({ id: contentId(l), quantity: l.quantity, item_price: l.unitPrice })),
      num_items: quote.lines.reduce((n, l) => n + l.quantity, 0),
      value: quote.total,
      currency: "PKR",
    });
  }, [quote]);

  /** Abandoned-cart follow-up: remember contact details as soon as they're typed (on blur). */
  const captureContact = () => {
    const digits = customer.phone.replace(/[^0-9]/g, "");
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email);
    if (digits.length < 10 && !emailOk) return;
    collect({ type: "contact", cartId: cartId(), contact: { name: customer.name, phone: digits.length >= 10 ? customer.phone : "", email: emailOk ? customer.email : "", city: customer.city } });
  };

  const set = (k: keyof typeof customer) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setCustomer((c) => ({ ...c, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, customer, paymentMethod: payment, couponCode: coupon, cartId: cartId(), startedAt: startedAt.current, website: honeypot }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't place your order");
      const { notes: _n, ...remember } = customer;
      void _n;
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify(remember));
      clear();
      resetCartId();
      router.push(`/order/${encodeURIComponent(data.number)}?t=${encodeURIComponent(data.token)}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  if (!hydrated) return <div className="mt-10 h-64 animate-pulse rounded-xl bg-surface" />;
  if (!lines.length) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-line py-16 text-center">
        <p className="font-semibold">Your cart is empty</p>
        <Link href="/shop" className="btn-brand mt-4">
          Browse products
        </Link>
      </div>
    );
  }

  const blocked = Boolean(quote?.problems.length) || !quote;
  const input = "field-input h-11";

  return (
    <form onSubmit={submit} onBlur={captureContact} className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {/* Honeypot: hidden from people, bots fill it in. */}
      <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} name="website" />
        </label>
      </div>
      <div className="space-y-6">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Contact & delivery</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="field-label">Full name *</span>
              <input required value={customer.name} onChange={set("name")} autoComplete="name" className={input} />
            </label>
            <label>
              <span className="field-label">Phone *</span>
              <input required type="tel" value={customer.phone} onChange={set("phone")} autoComplete="tel" placeholder="0300 1234567" className={input} />
            </label>
            <label>
              <span className="field-label">Email (for receipt)</span>
              <input type="email" value={customer.email} onChange={set("email")} autoComplete="email" className={input} />
            </label>
            <label className="sm:col-span-2">
              <span className="field-label">Delivery address *</span>
              <textarea required rows={2} value={customer.address} onChange={set("address")} autoComplete="street-address" placeholder="House / flat, street, area" className="field-input" />
            </label>
            <label>
              <span className="field-label">City *</span>
              <input required value={customer.city} onChange={set("city")} autoComplete="address-level2" placeholder="Karachi" className={input} />
            </label>
            <label className="sm:col-span-2">
              <span className="field-label">Order notes</span>
              <textarea rows={2} value={customer.notes} onChange={set("notes")} placeholder="Landmark, preferred delivery time…" className="field-input" />
            </label>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Payment</h2>
          <div className="space-y-2">
            {methods.map((m) => (
              <label key={m.id} className={cn("flex cursor-pointer gap-3 rounded-lg border p-4 transition", payment === m.id ? "border-brand bg-brand/5" : "border-line hover:border-ink")}>
                <input type="radio" name="payment" value={m.id} checked={payment === m.id} onChange={() => setPayment(m.id)} className="mt-1 accent-[var(--color-brand)]" />
                <span>
                  <span className="block font-semibold">{m.label}</span>
                  {m.instructions && <span className="mt-0.5 block text-sm text-ink-soft">{m.instructions}</span>}
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-40">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg font-bold">Order summary</h2>
          <ul className="divide-y divide-line">
            {(quote?.lines ?? []).map((l, i) => (
              <li key={i} className="flex gap-3 py-3">
                <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded border border-line bg-white p-1">
                  {l.image ? (
                    <SmartImage src={l.image} alt={l.title} sizes="64px" width={160} height={160} className="h-full w-full object-contain" />
                  ) : (
                    <Icon name="box" size={18} className="text-muted" />
                  )}
                  <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">{l.quantity}</span>
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="line-clamp-2">{l.title}</span>
                  {l.variantTitle && <span className="text-xs text-muted">{l.variantTitle}</span>}
                </span>
                <span className="text-sm font-semibold">{formatPrice(l.lineTotal)}</span>
              </li>
            ))}
          </ul>

          {quote?.problems.length ? (
            <div className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
              {quote.problems.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="mt-1 font-semibold">Please update your cart to continue.</p>
            </div>
          ) : null}
          {quoteError && <p className="mt-3 text-sm text-red-600">{quoteError}</p>}

          {hasCoupons && (
            <div className="mt-4 flex gap-2">
              <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" className="field-input h-10 uppercase" aria-label="Coupon code" />
              <button type="button" onClick={() => setCoupon(couponInput.trim())} className="btn-outline h-10">
                Apply
              </button>
            </div>
          )}
          {quote?.couponMessage && <p className={cn("mt-2 text-xs", quote.couponCode ? "text-emerald-700" : "text-red-600")}>{quote.couponMessage}</p>}

          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd>{quote ? formatPrice(quote.subtotal) : "…"}</dd>
            </div>
            {quote && quote.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Discount ({quote.couponCode})</dt>
                <dd>−{formatPrice(quote.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd>{quote ? (quote.shipping ? formatPrice(quote.shipping) : "Free") : "…"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-brand">{quote ? formatPrice(quote.total) : "…"}</dd>
            </div>
          </dl>

          {error && (
            <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button disabled={blocked || submitting} className="btn-brand mt-5 h-12 w-full uppercase tracking-wide">
            {submitting ? "Placing order…" : `Place order${quote ? ` · ${formatPrice(quote.total)}` : ""}`}
          </button>
          <p className="mt-3 text-center text-xs text-muted">We&apos;ll call you to confirm before dispatch.</p>
          <p className="mt-2 text-center text-[11px] leading-4 text-muted">If you don&apos;t finish your order, we may contact you about the items in your cart.</p>
        </section>
      </aside>
    </form>
  );
}
