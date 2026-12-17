"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Category, Product } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { discountPercent, extractModel, formatPrice, slugify } from "@/lib/utils";
import { api, ImageField, ImageSizeNote, move, Panel, ReorderButtons, Select, TextArea, TextInput, Toggle, uploadImage, useAdminUi } from "./ui";
import { IMAGE_SIZES, readImageSize, sizeWarning } from "@/lib/image-sizes";

const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_URL || "https://yourstore.pk").replace(/^https?:\/\//, "").replace(/\/$/, "");

export function ProductForm({ initial, categories, brands = [] }: { initial: Product; categories: Category[]; brands?: string[] }) {
  const router = useRouter();
  const { toast, confirm } = useAdminUi();
  const isNew = !initial.id;
  const [p, setP] = useState<Product>(initial);
  const [handleTouched, setHandleTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [discount, setDiscount] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Product>) => setP((x) => ({ ...x, ...patch }));
  const setOverrides = (patch: Partial<NonNullable<Product["overrides"]>>) => setP((x) => ({ ...x, overrides: { ...x.overrides, ...patch } }));
  const off = discountPercent(p.price, p.compareAtPrice);
  const mains = categories.filter((c) => c.group === "main");

  async function save() {
    setSaving(true);
    try {
      const body = { ...p, price: Number(p.price), compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null, optionName: p.options[0]?.name };
      const saved = isNew ? await api<Product>("POST", "/api/admin/products", body) : await api<Product>("PUT", `/api/admin/products/${encodeURIComponent(p.id)}`, body);
      toast("success", isNew ? "Product created and live on the store" : "Product saved");
      if (isNew) router.replace(`/admin/products/${encodeURIComponent(saved.id)}`);
      else setP(saved);
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!(await confirm({ title: "Delete product?", message: `"${p.title}" will be removed from the store. This can't be undone.` }))) return;
    try {
      await api("DELETE", `/api/admin/products/${encodeURIComponent(p.id)}`);
      toast("success", "Product deleted");
      router.replace("/admin/products");
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      const warnings: string[] = [];
      for (const f of Array.from(files)) {
        const warning = sizeWarning(IMAGE_SIZES.product, await readImageSize(f));
        if (warning) warnings.push(`${f.name}: ${warning}`);
        urls.push(await uploadImage(f));
      }
      setP((x) => ({ ...x, images: [...x.images, ...urls.map((src) => ({ src, alt: x.title }))] }));
      toast("success", `${urls.length} image${urls.length > 1 ? "s" : ""} uploaded. Save to publish.`);
      if (warnings.length) toast("warning", warnings.join(" "));
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function applyDiscount() {
    const pct = Number(discount);
    if (!(pct > 0 && pct < 100)) return toast("error", "Enter a discount between 1 and 99");
    const original = p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : Number(p.price);
    set({ compareAtPrice: original, price: Math.round(original * (1 - pct / 100)) });
    setDiscount("");
  }

  function toggleCategory(slug: string) {
    set({ categories: p.categories.includes(slug) ? p.categories.filter((c) => c !== slug) : [...p.categories, slug] });
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <Icon name="chevron-left" size={15} /> Products
          </Link>
          <h1 className="mt-1 truncate text-2xl font-bold tracking-tight">{isNew ? "Add product" : p.title || "Edit product"}</h1>
        </div>
        <div className="flex shrink-0 gap-2">
          {!isNew && (
            <>
              <a href={`/products/${p.handle}`} target="_blank" className="btn-outline">
                <Icon name="eye" size={16} /> View
              </a>
              <button onClick={remove} className="btn-outline text-red-600 hover:border-red-600">
                <Icon name="trash" size={16} /> Delete
              </button>
            </>
          )}
          <button onClick={save} disabled={saving} className="btn-brand min-w-32">
            {saving ? "Saving…" : isNew ? "Create product" : "Save changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Product details">
            <TextInput
              label="Title"
              value={p.title}
              required
              onChange={(v) =>
                set({
                  title: v,
                  ...(handleTouched ? {} : { handle: slugify(v) }),
                  ...(!p.model || p.model === extractModel(p.title) ? { model: extractModel(v) ?? p.model } : {}),
                })
              }
              placeholder="e.g. Longi Hi-MO 585W N-Type Bifacial Solar Panel"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Model code" value={p.model} onChange={(v) => set({ model: v })} placeholder="e.g. LR5-72HTH-585M" hint="Detected from the title automatically." />
              <TextInput
                label="URL handle"
                value={p.handle}
                onChange={(v) => {
                  setHandleTouched(true);
                  set({ handle: v });
                }}
                hint={`/products/${p.handle || "…"}`}
              />
            </div>
            <label className="block">
              <span className="field-label">Brand</span>
              <input list="brand-options" value={p.vendor} onChange={(e) => set({ vendor: e.target.value })} placeholder="Choose or type a brand" className="field-input" />
              <datalist id="brand-options">
                {brands.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              <span className="field-hint block">The product appears on that brand&apos;s page and in the shop&apos;s brand filter. Manage the brand list in Site &amp; Checkout → Brands.</span>
            </label>
            <TextArea label="Description" rows={6} value={p.description} onChange={(v) => set({ description: v })} />
          </Panel>

          <Panel title="Search engine (SEO)" description="How this product looks on Google and when shared on Facebook/WhatsApp. Leave empty to generate from the title and description.">
            <div className="rounded-lg border border-line bg-white p-4" aria-label="Google preview">
              <p className="truncate text-xs text-emerald-800">{SITE_HOST} › products › {p.handle || "…"}</p>
              <p className="mt-0.5 line-clamp-1 text-lg text-[#1a0dab]">{(p.seoTitle || `${p.title || "Product title"} Price in Pakistan`) + " | Sind Radio House"}</p>
              <p className="mt-0.5 line-clamp-2 text-sm text-ink-soft">
                {p.seoDescription || (p.description || "").replace(/\s+/g, " ").slice(0, 155) || "Buy at the best price in Pakistan from Sind Radio House, Karachi. Genuine products with official warranty."}
              </p>
            </div>
            <TextInput
              label="SEO title"
              value={p.seoTitle ?? ""}
              onChange={(v) => set({ seoTitle: v })}
              maxLength={70}
              placeholder={`${p.title || "Product"} Price in Pakistan`}
              hint={`${(p.seoTitle ?? "").length}/60 recommended. Put the model code and "price in Pakistan" first.`}
            />
            <TextArea
              label="Meta description"
              rows={3}
              value={p.seoDescription ?? ""}
              onChange={(v) => set({ seoDescription: v })}
              maxLength={170}
              hint={`${(p.seoDescription ?? "").length}/155 recommended. Mention key specs, warranty and delivery.`}
            />
            <TextInput
              label="URL slug"
              value={p.handle}
              onChange={(v) => {
                setHandleTouched(true);
                set({ handle: v.toLowerCase().replace(/[^a-z0-9-]+/g, "-") });
              }}
              hint={`/products/${p.handle || "…"} · Changing it breaks old links shared on social media.`}
            />
            <p className="text-xs text-muted">Product pages automatically include OpenGraph tags, a canonical URL and Google &ldquo;Product&rdquo; structured data (price, stock, brand, SKU). Image alt text is set per image above.</p>
          </Panel>

          <Panel title="Images" description="The first image is the main one. Use the arrows to reorder.">
            <ImageSizeNote spec={IMAGE_SIZES.product} />
            {p.images.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {p.images.map((img, i) => (
                  <li key={img.src + i} className="group relative rounded-lg border border-line bg-white p-2">
                    {i === 0 && <span className="absolute left-2 top-2 z-10 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">MAIN</span>}
                    <img src={img.src} alt="" className="aspect-square w-full object-contain" />
                    <input
                      value={img.alt}
                      onChange={(e) => set({ images: p.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)) })}
                      placeholder="Alt text (describe the image)"
                      className="field-input mt-2 px-2 py-1 text-xs"
                      aria-label={`Alt text for image ${i + 1}`}
                    />
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex">
                        <button type="button" disabled={i === 0} onClick={() => set({ images: move(p.images, i, i - 1) })} className="grid h-7 w-7 place-items-center rounded hover:bg-surface disabled:opacity-30" aria-label="Move left">
                          <Icon name="chevron-left" size={15} />
                        </button>
                        <button type="button" disabled={i === p.images.length - 1} onClick={() => set({ images: move(p.images, i, i + 1) })} className="grid h-7 w-7 place-items-center rounded hover:bg-surface disabled:opacity-30" aria-label="Move right">
                          <Icon name="chevron-right" size={15} />
                        </button>
                      </div>
                      <button type="button" onClick={() => set({ images: p.images.filter((_, j) => j !== i) })} className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove image">
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="btn-dark">
                <Icon name="upload" size={16} /> {uploading ? "Uploading…" : "Upload images"}
              </button>
              <div className="flex flex-1 gap-2">
                <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="…or paste an image URL" className="field-input" aria-label="Image URL" />
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    if (!/^(https?:\/\/|\/)/.test(imageUrl.trim())) return toast("error", "Enter a full image URL starting with https://");
                    set({ images: [...p.images, { src: imageUrl.trim(), alt: p.title }] });
                    setImageUrl("");
                  }}
                >
                  Add
                </button>
              </div>
            </div>
            <input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </Panel>

          <Panel title="Pricing" description="Selling price is what customers pay. Set an original price to show a sale badge and strikethrough.">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Selling price (Rs.)" type="number" min={0} value={p.price || ""} onChange={(v) => set({ price: Number(v) })} required />
              <TextInput
                label="Original price (Rs.)"
                type="number"
                min={0}
                value={p.compareAtPrice ?? ""}
                onChange={(v) => set({ compareAtPrice: v ? Number(v) : null })}
                hint={off !== null ? `Shows "Sale ${off}%" · customer saves ${formatPrice((p.compareAtPrice ?? 0) - p.price)}` : "Leave empty when not on sale."}
              />
            </div>
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-surface p-3">
              <TextInput label="Quick discount %" type="number" min={1} max={99} value={discount} onChange={setDiscount} className="w-36" />
              <button type="button" className="btn-outline" onClick={applyDiscount}>
                Apply discount
              </button>
              {off !== null && (
                <button type="button" className="btn text-muted hover:text-ink" onClick={() => set({ price: p.compareAtPrice ?? p.price, compareAtPrice: null })}>
                  End sale
                </button>
              )}
            </div>
          </Panel>

          <Panel
            title="Options / variants"
            description="Use when options differ in price or stock, e.g. Blue / Pink. Each option has its own price; cards show the lowest. Leave empty for a single-price product."
          >
            {p.variants.length > 0 && (
              <TextInput label="Option name" value={p.options[0]?.name ?? "Color"} onChange={(v) => set({ options: [{ name: v, values: p.variants.map((x) => x.title) }] })} className="max-w-xs" />
            )}
            {p.variants.map((v, i) => {
              const setV = (patch: Partial<typeof v>) => set({ variants: p.variants.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={v.id || i} className="grid grid-cols-2 items-end gap-2 rounded-md border border-line p-2 sm:grid-cols-[1fr_130px_130px_auto_auto]">
                  <TextInput label={i === 0 ? "Name" : ""} value={v.title} onChange={(t) => setV({ title: t })} placeholder="e.g. Blue" />
                  <TextInput label={i === 0 ? "Price (Rs.)" : ""} type="number" min={0} value={v.price || ""} onChange={(t) => setV({ price: Number(t) })} />
                  <TextInput label={i === 0 ? "Original (Rs.)" : ""} type="number" min={0} value={v.compareAtPrice ?? ""} onChange={(t) => setV({ compareAtPrice: t ? Number(t) : null })} />
                  <label className="flex h-10 items-center gap-1.5 text-sm">
                    <input type="checkbox" checked={v.available} onChange={(e) => setV({ available: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" /> In stock
                  </label>
                  <button type="button" onClick={() => set({ variants: p.variants.filter((_, j) => j !== i) })} className="grid h-10 w-10 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove option">
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="btn-outline py-2"
              onClick={() =>
                set({
                  variants: [
                    ...p.variants,
                    { id: "", title: "", sku: null, price: p.price, compareAtPrice: p.compareAtPrice, available: true, options: [], imageSrc: null },
                  ],
                })
              }
            >
              <Icon name="plus" size={16} /> Add option
            </button>
          </Panel>

          <Panel title="Colour swatches" description="Optional. Customers pick a colour on the product page.">
            {p.swatches.map((s, i) => (
              <div key={i} className="flex items-end gap-2">
                <label className="shrink-0">
                  <span className="field-label">Colour</span>
                  <input type="color" value={s.hex} onChange={(e) => set({ swatches: p.swatches.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)) })} className="h-10 w-14 cursor-pointer rounded-md border border-line" />
                </label>
                <TextInput label="Name" value={s.name} onChange={(v) => set({ swatches: p.swatches.map((x, j) => (j === i ? { ...x, name: v } : x)) })} className="flex-1" placeholder="e.g. Black" />
                <button type="button" onClick={() => set({ swatches: p.swatches.filter((_, j) => j !== i) })} className="grid h-10 w-10 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove swatch">
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
            <button type="button" className="btn-outline py-2" onClick={() => set({ swatches: [...p.swatches, { name: "", hex: "#1d1d1f" }] })}>
              <Icon name="plus" size={16} /> Add colour
            </button>
          </Panel>

          <Panel title="Specifications" description="Shown as a table on the product page, e.g. Capacity → 1.5 Litre.">
            {p.specs.map((s, i) => (
              <div key={i} className="flex items-end gap-2">
                <ReorderButtons index={i} length={p.specs.length} onMove={(a, b) => set({ specs: move(p.specs, a, b) })} />
                <TextInput label={i === 0 ? "Label" : ""} value={s.label} onChange={(v) => set({ specs: p.specs.map((x, j) => (j === i ? { ...x, label: v } : x)) })} className="w-2/5" placeholder="Power" />
                <TextInput label={i === 0 ? "Value" : ""} value={s.value} onChange={(v) => set({ specs: p.specs.map((x, j) => (j === i ? { ...x, value: v } : x)) })} className="flex-1" placeholder="1000 W" />
                <button type="button" onClick={() => set({ specs: p.specs.filter((_, j) => j !== i) })} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove spec">
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
            <button type="button" className="btn-outline py-2" onClick={() => set({ specs: [...p.specs, { label: "", value: "" }] })}>
              <Icon name="plus" size={16} /> Add specification
            </button>
          </Panel>
          <Panel title="Page overrides" description="Optional. Replaces parts of the global Product page template (Page Builder → Product Detail Page) for this product only.">
            <TextInput
              label="Custom badge"
              value={p.overrides?.badge}
              onChange={(v) => setOverrides({ badge: v })}
              placeholder="e.g. Ramadan offer"
              maxLength={30}
              hint="Shown on this product's card and page."
            />
            <TextArea label="Warranty text" rows={3} value={p.overrides?.warrantyText} onChange={(v) => setOverrides({ warrantyText: v })} hint="Empty = the template's warranty message." />
            <ImageField
              label="Promotional banner"
              value={p.overrides?.banner?.image}
              onChange={(v) => setOverrides({ banner: { href: "", alt: "", ...p.overrides?.banner, image: v } })}
              size="promoBanner"
              hint="Shown on this product's page instead of the template banner (even if that one is hidden)."
            />
            {p.overrides?.banner?.image && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput label="Banner link" value={p.overrides.banner.href} onChange={(v) => setOverrides({ banner: { image: "", alt: "", ...p.overrides?.banner, href: v } })} placeholder="/collections/sale" />
                <TextInput label="Banner alt text" value={p.overrides.banner.alt} onChange={(v) => setOverrides({ banner: { image: "", href: "", ...p.overrides?.banner, alt: v } })} />
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Visibility">
            <Select label="Status" value={p.status} onChange={(v) => set({ status: v })} options={[{ value: "active", label: "Active (visible on store)" }, { value: "draft", label: "Draft (hidden)" }]} />
            <Toggle label="In stock" hint="Sold-out products can't be added to cart." checked={p.available} onChange={(v) => set({ available: v })} />
            <TextInput
              label="Stock quantity"
              type="number"
              min={0}
              value={p.stock ?? ""}
              onChange={(v) => set(v === "" ? { stock: null } : { stock: Math.max(0, Number(v)), available: Number(v) > 0 })}
              hint="Optional. When set, each order reduces it and the product sells out at 0. Cancelled orders return stock."
            />
          </Panel>

          <Panel title="Homepage sections">
            <Toggle label="Best Seller" checked={Boolean(p.flags.bestSeller)} onChange={(v) => set({ flags: { ...p.flags, bestSeller: v } })} />
            <Toggle label="Featured" checked={Boolean(p.flags.featured)} onChange={(v) => set({ flags: { ...p.flags, featured: v } })} />
            <Toggle label="New Arrival" checked={Boolean(p.flags.newArrival)} onChange={(v) => set({ flags: { ...p.flags, newArrival: v } })} />
          </Panel>

          <Panel title="Categories">
            <div className="space-y-3">
              {mains.map((m) => {
                const subs = categories.filter((c) => c.parent === m.slug);
                return (
                  <div key={m.id}>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input type="checkbox" checked={p.categories.includes(m.slug)} onChange={() => toggleCategory(m.slug)} className="h-4 w-4 accent-[var(--color-brand)]" />
                      {m.name}
                    </label>
                    {subs.map((s) => (
                      <label key={s.id} className="ml-6 mt-1.5 flex items-center gap-2 text-sm text-ink-soft">
                        <input type="checkbox" checked={p.categories.includes(s.slug)} onChange={() => toggleCategory(s.slug)} className="h-4 w-4 accent-[var(--color-brand)]" />
                        {s.name}
                      </label>
                    ))}
                  </div>
                );
              })}
              {categories
                .filter((c) => c.group === "sub" && !mains.some((m) => m.slug === c.parent))
                .map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={p.categories.includes(s.slug)} onChange={() => toggleCategory(s.slug)} className="h-4 w-4 accent-[var(--color-brand)]" />
                    {s.name}
                  </label>
                ))}
            </div>
          </Panel>

          <Panel title="Search tags">
            <TextInput
              label="Tags"
              value={p.tags.join(", ")}
              onChange={(v) => set({ tags: v.split(",").map((t) => t.trim()).filter(Boolean) })}
              hint="Comma separated. Helps customers find this product in search."
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
