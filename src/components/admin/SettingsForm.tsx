"use client";

import Link from "next/link";
import { useState } from "react";
import type { BrandInfo, FooterColumn, SiteSettings } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { slugify } from "@/lib/utils";
import { api, ImageField, move, PageHeader, Panel, ReorderButtons, Select, StringList, TextArea, TextInput, useAdminUi } from "./ui";

const PLATFORMS = ["facebook", "instagram", "linkedin", "youtube", "tiktok", "x"] as const;

export function SettingsForm({ initial, env }: { initial: SiteSettings; env?: { leopardsKeyInEnv: boolean } }) {
  const { toast } = useAdminUi();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const upd = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => setS((x) => ({ ...x, [key]: value }));

  async function save() {
    setSaving(true);
    try {
      setS(await api<SiteSettings>("PUT", "/api/admin/settings", s));
      toast("success", "Settings saved");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const setColumn = (i: number, col: FooterColumn) => upd("footer", { ...s.footer, columns: s.footer.columns.map((c, j) => (j === i ? col : c)) });

  const saveButton = (
    <button onClick={save} disabled={saving} className="btn-brand min-w-28">
      {saving ? "Saving…" : "Save settings"}
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Site & footer" description="Brand, contact details, social links, footer menus and SEO." actions={saveButton} />

      <Panel title="Brand">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Brand name" value={s.brand.name} onChange={(v) => upd("brand", { ...s.brand, name: v })} />
          <TextInput label="Short name" value={s.brand.shortName} onChange={(v) => upd("brand", { ...s.brand, shortName: v })} />
        </div>
        <TextInput label="Tagline" value={s.brand.tagline} onChange={(v) => upd("brand", { ...s.brand, tagline: v })} />
        <ImageField label="Logo" value={s.brand.logo} onChange={(v) => upd("brand", { ...s.brand, logo: v })} size="logo" />
        <label className="block">
          <span className="field-label">Brand colour</span>
          <div className="flex items-center gap-2">
            <input type="color" value={s.brand.primaryColor} onChange={(e) => upd("brand", { ...s.brand, primaryColor: e.target.value })} className="h-10 w-14 cursor-pointer rounded-md border border-line" />
            <input value={s.brand.primaryColor} onChange={(e) => upd("brand", { ...s.brand, primaryColor: e.target.value })} className="field-input w-32" aria-label="Brand colour hex" />
          </div>
          <span className="field-hint block">Used for buttons, badges and highlights across the store.</span>
        </label>
      </Panel>

      <div id="brands" className="scroll-mt-20">
        <Panel title="Brands" description="Brands you sell. They appear in the homepage “Top brands” strip, at /brands and in the shop's brand filter. A product belongs to a brand when its Brand field matches the name.">
          {s.brands.map((b, i) => {
            const setBrand = (patch: Partial<BrandInfo>) => upd("brands", s.brands.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={i} className="rounded-lg border border-line p-4">
                <div className="flex items-end gap-2">
                  <ReorderButtons index={i} length={s.brands.length} onMove={(a, c) => upd("brands", move(s.brands, a, c))} />
                  <TextInput label="Brand name" value={b.name} onChange={(v) => setBrand({ name: v, slug: b.slug && b.slug !== slugify(b.name) ? b.slug : slugify(v) })} className="flex-1" />
                  <label className="block">
                    <span className="field-label">Colour</span>
                    <input type="color" value={b.color} onChange={(e) => setBrand({ color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-md border border-line" aria-label={`${b.name || "Brand"} colour`} />
                  </label>
                  <button type="button" onClick={() => upd("brands", s.brands.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove brand">
                    <Icon name="trash" size={16} />
                  </button>
                </div>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <TextInput label="Page address" value={b.slug} onChange={(v) => setBrand({ slug: slugify(v) })} hint={`/brands/${b.slug || "…"}`} />
                  <TextInput label="Short line" value={b.tagline} onChange={(v) => setBrand({ tagline: v })} placeholder="e.g. Inverter ACs, LED TVs and refrigerators" />
                </div>
                <div className="mt-3">
                  <ImageField label="Logo (optional)" value={b.logo} onChange={(v) => setBrand({ logo: v || undefined })} size="brandLogo" />
                </div>
              </div>
            );
          })}
          <button type="button" className="btn-outline py-2" onClick={() => upd("brands", [...s.brands, { slug: "", name: "", color: "#1f3c99" }])}>
            <Icon name="plus" size={16} /> Add brand
          </button>
        </Panel>
      </div>

      <Panel title="Service highlights" description="The strip under the hero (delivery, warranty, support…).">
        {s.usps.map((u, i) => (
          <div key={i} className="flex items-end gap-2">
            <ReorderButtons index={i} length={s.usps.length} onMove={(a, b) => upd("usps", move(s.usps, a, b))} />
            <TextInput label={i === 0 ? "Title" : ""} value={u.title} onChange={(v) => upd("usps", s.usps.map((x, j) => (j === i ? { ...x, title: v } : x)))} className="flex-1" />
            <TextInput label={i === 0 ? "Text" : ""} value={u.text} onChange={(v) => upd("usps", s.usps.map((x, j) => (j === i ? { ...x, text: v } : x)))} className="flex-[1.4]" />
            <button type="button" onClick={() => upd("usps", s.usps.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove">
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
        {s.usps.length < 6 && (
          <button type="button" className="btn-outline py-2" onClick={() => upd("usps", [...s.usps, { title: "", text: "" }])}>
            <Icon name="plus" size={16} /> Add highlight
          </button>
        )}
      </Panel>

      <Panel title="Contact details">
        <TextArea label="Address" rows={2} value={s.contact.address} onChange={(v) => upd("contact", { ...s.contact, address: v })} />
        <StringList label="Phone numbers" values={s.contact.phones} onChange={(v) => upd("contact", { ...s.contact, phones: v })} placeholder="021-32724523" hint="The first number appears in the header and the cart's call-to-order button." />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Email" type="email" value={s.contact.email} onChange={(v) => upd("contact", { ...s.contact, email: v })} />
          <TextInput label="WhatsApp number" value={s.contact.whatsapp} onChange={(v) => upd("contact", { ...s.contact, whatsapp: v })} placeholder="92300xxxxxxx" />
        </div>
        <TextInput label="Opening hours" value={s.contact.hours} onChange={(v) => upd("contact", { ...s.contact, hours: v })} placeholder="Mon–Sat, 9am–6pm" />
      </Panel>

      <Panel title="Social links">
        {s.socials.map((so, i) => (
          <div key={i} className="flex items-end gap-2">
            <Select
              label={i === 0 ? "Platform" : ""}
              value={so.platform}
              onChange={(v) => upd("socials", s.socials.map((x, j) => (j === i ? { ...x, platform: v } : x)))}
              options={PLATFORMS.map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1) }))}
              className="w-40"
            />
            <TextInput label={i === 0 ? "URL" : ""} value={so.url} onChange={(v) => upd("socials", s.socials.map((x, j) => (j === i ? { ...x, url: v } : x)))} className="flex-1" />
            <button type="button" onClick={() => upd("socials", s.socials.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove">
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
        <button type="button" className="btn-outline py-2" onClick={() => upd("socials", [...s.socials, { platform: "youtube", url: "" }])}>
          <Icon name="plus" size={16} /> Add social link
        </button>
      </Panel>

      <Panel title="Footer">
        <TextArea label="About text" rows={3} value={s.footer.about} onChange={(v) => upd("footer", { ...s.footer, about: v })} />
        {s.footer.columns.map((col, i) => (
          <div key={i} className="rounded-lg border border-line p-4">
            <div className="mb-3 flex items-end gap-2">
              <TextInput label="Column title" value={col.title} onChange={(v) => setColumn(i, { ...col, title: v })} className="flex-1" />
              <button type="button" onClick={() => upd("footer", { ...s.footer, columns: s.footer.columns.filter((_, j) => j !== i) })} className="btn-outline py-2 text-red-600">
                Remove column
              </button>
            </div>
            <div className="space-y-2">
              {col.links.map((l, k) => (
                <div key={k} className="flex gap-2">
                  <ReorderButtons index={k} length={col.links.length} onMove={(a, b) => setColumn(i, { ...col, links: move(col.links, a, b) })} />
                  <input value={l.label} onChange={(e) => setColumn(i, { ...col, links: col.links.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)) })} placeholder="Label" className="field-input w-2/5" aria-label="Link label" />
                  <input value={l.href} onChange={(e) => setColumn(i, { ...col, links: col.links.map((x, j) => (j === k ? { ...x, href: e.target.value } : x)) })} placeholder="/page or https://…" className="field-input flex-1" aria-label="Link URL" />
                  <button type="button" onClick={() => setColumn(i, { ...col, links: col.links.filter((_, j) => j !== k) })} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove link">
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn-outline py-2" onClick={() => setColumn(i, { ...col, links: [...col.links, { label: "", href: "" }] })}>
                <Icon name="plus" size={16} /> Add link
              </button>
            </div>
          </div>
        ))}
        {s.footer.columns.length < 4 && (
          <button type="button" className="btn-outline" onClick={() => upd("footer", { ...s.footer, columns: [...s.footer.columns, { title: "New column", links: [] }] })}>
            <Icon name="plus" size={16} /> Add footer column
          </button>
        )}
        <StringList label="Payment badges" values={s.footer.paymentBadges} onChange={(v) => upd("footer", { ...s.footer, paymentBadges: v })} placeholder="Cash on Delivery" />
        <TextInput label="Copyright line" value={s.footer.copyright} onChange={(v) => upd("footer", { ...s.footer, copyright: v })} hint="{year} is replaced with the current year." />
      </Panel>

      <Panel title="Newsletter">
        <TextInput label="Heading" value={s.newsletter.title} onChange={(v) => upd("newsletter", { ...s.newsletter, title: v })} />
        <TextInput label="Text" value={s.newsletter.text} onChange={(v) => upd("newsletter", { ...s.newsletter, text: v })} />
      </Panel>

      <Panel title="Checkout & payments" description="Orders are placed on this website and appear under Orders. No third-party checkout is involved.">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput label="Delivery fee (Rs.)" type="number" min={0} value={s.checkout.shippingFee} onChange={(v) => upd("checkout", { ...s.checkout, shippingFee: Number(v) || 0 })} />
          <TextInput
            label="Free delivery over (Rs.)"
            type="number"
            min={0}
            value={s.checkout.freeShippingOver ?? ""}
            onChange={(v) => upd("checkout", { ...s.checkout, freeShippingOver: v ? Number(v) : null })}
            hint="Empty = never free"
          />
          <TextInput label="Order ID prefix" value={s.checkout.orderPrefix} onChange={(v) => upd("checkout", { ...s.checkout, orderPrefix: v.toUpperCase() })} hint={`e.g. ${s.checkout.orderPrefix || "GN"}-${new Date().getFullYear()}-0001`} />
        </div>
        {(["cod", "bank_transfer", "card"] as const).map((m) => {
          const p = s.checkout.payments[m];
          const setP = (patch: Partial<typeof p>) => upd("checkout", { ...s.checkout, payments: { ...s.checkout.payments, [m]: { ...p, ...patch } } });
          return (
            <div key={m} className="rounded-lg border border-line p-4">
              <label className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={p.enabled} onChange={(e) => setP({ enabled: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />
                Offer {p.label}
                {m === "card" && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">Placeholder: no gateway connected</span>}
              </label>
              <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
                <TextInput label="Label" value={p.label} onChange={(v) => setP({ label: v })} />
                <TextArea label="Instructions shown to the customer" rows={2} value={p.instructions} onChange={(v) => setP({ instructions: v })} />
              </div>
            </div>
          );
        })}
        <div>
          <span className="field-label">Coupon codes</span>
          <div className="space-y-2">
            {s.checkout.coupons.map((c, i) => {
              const setC = (patch: Partial<typeof c>) => upd("checkout", { ...s.checkout, coupons: s.checkout.coupons.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="grid grid-cols-2 items-center gap-2 rounded-md border border-line p-2 sm:grid-cols-[1fr_120px_100px_130px_auto_auto]">
                  <input value={c.code} onChange={(e) => setC({ code: e.target.value.toUpperCase() })} placeholder="CODE" className="field-input uppercase" aria-label="Coupon code" />
                  <select value={c.type} onChange={(e) => setC({ type: e.target.value as "percent" | "fixed" })} className="field-input" aria-label="Discount type">
                    <option value="percent">% off</option>
                    <option value="fixed">Rs. off</option>
                  </select>
                  <input type="number" min={0} value={c.value} onChange={(e) => setC({ value: Number(e.target.value) })} className="field-input" aria-label="Discount value" />
                  <input type="number" min={0} value={c.minSubtotal} onChange={(e) => setC({ minSubtotal: Number(e.target.value) })} placeholder="Min subtotal" className="field-input" aria-label="Minimum subtotal" title="Minimum subtotal" />
                  <label className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" checked={c.active} onChange={(e) => setC({ active: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" /> Active
                  </label>
                  <button type="button" onClick={() => upd("checkout", { ...s.checkout, coupons: s.checkout.coupons.filter((_, j) => j !== i) })} className="grid h-10 w-10 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove coupon">
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              );
            })}
            <button type="button" className="btn-outline py-2" onClick={() => upd("checkout", { ...s.checkout, coupons: [...s.checkout.coupons, { code: "", type: "percent", value: 10, minSubtotal: 0, active: true }] })}>
              <Icon name="plus" size={16} /> Add coupon
            </button>
          </div>
        </div>
      </Panel>

      <Panel title="Pages" description="About, Contact and policy pages (Shipping, Refund, Warranty, Privacy, Terms) are edited in the Page Builder.">
        <Link href="/admin/builder?page=policies" className="btn-outline w-fit">
          Open Page Builder → Policy Pages
        </Link>
      </Panel>

      <Panel title="Facebook Pixel" description="Sends PageView, ViewContent, AddToCart, InitiateCheckout and Purchase (with order ID, value in PKR and items) to Meta for ads and retargeting.">
        <TextInput
          label="Pixel ID"
          value={s.tracking.facebookPixelId}
          onChange={(v) => upd("tracking", { ...s.tracking, facebookPixelId: v.replace(/\s/g, "") })}
          placeholder="e.g. 123456789012345"
          hint="Meta Events Manager → Data sources → your Pixel → ID. Leave empty to turn the pixel off."
          inputMode="numeric"
        />
        {s.tracking.facebookPixelId && (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">Pixel is on. Check it with the Meta Pixel Helper browser extension or the Test Events tab in Events Manager.</p>
        )}
      </Panel>

      <Panel title="Leopard Courier" description="Book and track Leopards shipments from each order. Mock mode simulates bookings so staff can practise before the account is live.">
        <Select
          label="Mode"
          value={s.courier.leopards.mode}
          onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, mode: v } })}
          options={[
            { value: "mock", label: "Mock: simulate bookings (no real parcels)" },
            { value: "live", label: "Live: book real Leopards shipments" },
          ]}
        />
        {env?.leopardsKeyInEnv ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">API key and password are set in the server environment (LEOPARDS_API_KEY / LEOPARDS_API_PASSWORD). They take priority over the fields below.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="API key" value={s.courier.leopards.apiKey} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, apiKey: v } })} autoComplete="off" />
            <TextInput
              label="API password"
              type="password"
              value={s.courier.leopards.apiPassword}
              onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, apiPassword: v } })}
              autoComplete="new-password"
              hint="Stored on the server and never shown again. Prefer the LEOPARDS_API_PASSWORD environment variable."
            />
          </div>
        )}
        {s.courier.leopards.mode === "live" && !env?.leopardsKeyInEnv && !(s.courier.leopards.apiKey && s.courier.leopards.apiPassword) && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">Live mode needs an API key and password. Until they are set, bookings stay in mock mode.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Shipper name" value={s.courier.leopards.shipperName} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, shipperName: v } })} />
          <TextInput label="Shipper phone" value={s.courier.leopards.shipperPhone} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, shipperPhone: v } })} />
          <TextInput label="Shipper email" value={s.courier.leopards.shipperEmail} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, shipperEmail: v } })} />
          <TextInput label="Origin city ID" value={s.courier.leopards.originCity} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, originCity: v } })} hint='"self" uses your account default' />
        </div>
        <TextInput label="Pickup / shipper address" value={s.courier.leopards.shipperAddress} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, shipperAddress: v } })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Default parcel weight (grams)" type="number" min={1} value={s.courier.leopards.defaultWeightGrams} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, defaultWeightGrams: Number(v) || 1000 } })} />
          <TextInput label="API base URL" value={s.courier.leopards.baseUrl} onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, baseUrl: v } })} hint="Use the staging URL Leopards gives you for testing" />
        </div>
        <TextInput
          label="Public tracking link"
          value={s.courier.leopards.trackingUrlTemplate}
          onChange={(v) => upd("courier", { leopards: { ...s.courier.leopards, trackingUrlTemplate: v } })}
          hint="{cn} is replaced with the consignment number"
        />
      </Panel>

      <Panel title="Abandoned carts & analytics">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            label="Abandoned after (minutes)"
            type="number"
            min={10}
            value={s.analytics.abandonAfterMinutes}
            onChange={(v) => upd("analytics", { ...s.analytics, abandonAfterMinutes: Number(v) || 45 })}
            hint="A cart with no activity and no order for this long is listed as abandoned (10–1440)."
          />
          <TextInput
            label="Keep raw analytics for (days)"
            type="number"
            min={7}
            value={s.analytics.retentionDays}
            onChange={(v) => upd("analytics", { ...s.analytics, retentionDays: Number(v) || 180 })}
            hint="Older visit and cart events are deleted automatically."
          />
        </div>
      </Panel>

      <Panel title="SEO">
        <TextInput label="Default page title" value={s.seo.title} onChange={(v) => upd("seo", { ...s.seo, title: v })} />
        <TextArea label="Meta description" rows={2} value={s.seo.description} onChange={(v) => upd("seo", { ...s.seo, description: v })} />
      </Panel>

      <div className="flex justify-end">{saveButton}</div>
    </div>
  );
}
