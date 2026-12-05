"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PAGE_KEYS, type Category, type PageKey, type PageSection, type SectionType, type StaticPage } from "@/types/catalog";
import { BUILDER_PAGES, PAGE_TEMPLATES, SECTION_INFO, type BuilderPage } from "@/lib/page-templates";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { CrudManager, type CrudConfig } from "./CrudManager";
import { BlocksEditor } from "./BlocksEditor";
import { ImageField, PageHeader, Select, TextInput, Toggle } from "./ui";


const PAGE_LABEL: Record<BuilderPage, string> = {
  ...Object.fromEntries(PAGE_KEYS.map((k) => [k, PAGE_TEMPLATES[k].label])),
  policies: "Policy Pages (Privacy, Terms, Shipping…)",
} as Record<BuilderPage, string>;

const SOURCE_LABEL = { bestSeller: "Best Sellers", featured: "Featured", newArrival: "New Arrivals", onSale: "On sale", category: "Category" } as const;
const LAYOUT_LABEL = { grid: "Grid", rail: "Scrolling row", tabs: "Grid with category tabs" } as const;
const SORT_LABEL = { featured: "Featured", newest: "Newest", "price-asc": "Price: low to high", "price-desc": "Price: high to low", name: "Name A–Z" } as const;
const TRUST_ICONS = ["truck", "shield", "headset", "phone", "check", "star", "tag", "box", "bolt", "sparkle"];

/** Sample records the preview opens for global templates (every product, category, post). */
export interface PreviewSamples {
  products: { handle: string; title: string }[];
  categories: { slug: string; name: string }[];
  posts: { slug: string; title: string }[];
  productCount: number;
}

function defaultConfig(type: SectionType, categories: Category[]): PageSection["config"] {
  switch (type) {
    case "products":
      return { source: "bestSeller", layout: "rail", limit: 12, viewAllHref: "" };
    case "guides":
    case "related_posts":
      return { limit: 3 };
    case "related_products":
      return { limit: 10, layout: "rail" };
    case "category_cards":
      return { categorySlugs: categories.filter((x) => x.group === "main").slice(0, 4).map((x) => x.slug) };
    case "reviews":
    case "community":
      return { limit: 8 };
    case "product_main":
      return { buyBoxPosition: "right" };
    case "trust_badges":
      return { items: [] };
    case "content":
    case "image_text":
      return { blocks: [], imageSide: "left" };
    case "contact_form":
      return { askEmail: true, askPhone: true };
    case "post_header":
      return { showCover: true, showDate: true };
    case "collection_header":
      return { showImage: true };
    case "collection_products":
      return { sort: "featured" };
    default:
      return {};
  }
}

/** Section types whose heading/subheading are shown on the storefront. */
const NO_HEADING: SectionType[] = ["hero", "usps", "banner", "newsletter", "rich_text", "product_main", "product_banner", "collection_header", "collection_products", "post_header", "post_body", "page_hero", "map"];

export function PageBuilder({
  sections: initialSections,
  categories,
  staticPages: initialPages,
  samples,
  initialPage,
}: {
  sections: PageSection[];
  categories: Category[];
  staticPages: StaticPage[];
  samples: PreviewSamples;
  initialPage: BuilderPage;
}) {
  const [page, setPage] = useState<BuilderPage>(initialPage);
  const [sections, setSections] = useState(initialSections);
  const [staticPages, setStaticPages] = useState(initialPages);
  const [sample, setSample] = useState<Record<string, string>>({
    product: samples.products[0]?.handle ?? "",
    collection: samples.categories[0]?.slug ?? "",
    blog_post: samples.posts[0]?.slug ?? "",
    policies: initialPages[0]?.slug ?? "",
  });
  const [previewKey, setPreviewKey] = useState(0);

  const choosePage = (p: BuilderPage) => {
    setPage(p);
    const url = new URL(window.location.href);
    url.searchParams.set("page", p);
    window.history.replaceState(null, "", url);
  };

  const previewUrl = useMemo(() => {
    switch (page) {
      case "home":
        return "/";
      case "product":
        return sample.product ? `/products/${sample.product}` : "/shop";
      case "collection":
        return sample.collection ? `/collections/${sample.collection}` : "/shop";
      case "about":
        return "/about";
      case "contact":
        return "/contact";
      case "blog":
        return "/blog";
      case "blog_post":
        return sample.blog_post ? `/blog/${sample.blog_post}` : "/blog";
      case "policies":
        return sample.policies ? `/policies/${sample.policies}` : "/";
    }
  }, [page, sample]);

  const sampleOptions =
    page === "product"
      ? samples.products.map((p) => ({ value: p.handle, label: p.title }))
      : page === "collection"
        ? samples.categories.map((c) => ({ value: c.slug, label: c.name }))
        : page === "blog_post"
          ? samples.posts.map((p) => ({ value: p.slug, label: p.title }))
          : page === "policies"
            ? staticPages.map((p) => ({ value: p.slug, label: p.title }))
            : null;

  const onSectionsChanged = useCallback(
    (p: PageKey) => (items: PageSection[]) => {
      setSections((all) => [...all.filter((s) => s.page !== p), ...items]);
      setPreviewKey((k) => k + 1);
    },
    [],
  );

  const info = page === "policies" ? null : PAGE_TEMPLATES[page];

  return (
    <div>
      <PageHeader title="Page Builder" description="Choose a page, then add, reorder, show/hide or edit its sections. Changes go live as soon as they're saved." />

      {/* Shopify-style page selector */}
      <div className="sticky top-14 z-20 -mx-4 mb-5 border-y border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-3">
            <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-muted">Editing</span>
            <select
              id="builder-page"
              data-testid="page-selector"
              value={page}
              onChange={(e) => choosePage(e.target.value as BuilderPage)}
              className="field-input min-w-0 max-w-md flex-1 font-semibold"
              aria-label="Page to edit"
            >
              {BUILDER_PAGES.map((p) => (
                <option key={p} value={p}>
                  {PAGE_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          {sampleOptions && sampleOptions.length > 0 && (
            <label className="flex min-w-0 items-center gap-2 text-sm">
              <span className="shrink-0 text-muted">{page === "policies" ? "Preview page" : "Preview with"}</span>
              <select
                value={sample[page] ?? ""}
                onChange={(e) => setSample((s) => ({ ...s, [page]: e.target.value }))}
                className="field-input min-w-0 max-w-xs"
                aria-label="Preview record"
              >
                {sampleOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <a href={previewUrl} target="_blank" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:underline">
            View live <Icon name="external" size={14} />
          </a>
        </div>
        <p className="mt-2 text-xs text-muted">
          {info ? info.description : "Static pages served at /policies/<address>: Shipping, Refund, Warranty, Privacy, Terms and any page you add."}
        </p>
      </div>

      {info?.global && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Global template.</strong>{" "}
            {page === "product" ? (
              <>
                Changes apply to all {samples.productCount} products at once. To give one product its own badge, banner or warranty text, open it in{" "}
                <Link href="/admin/products" className="font-semibold underline">
                  Products
                </Link>{" "}
                → Page overrides.
              </>
            ) : page === "collection" ? (
              <>Changes apply to every category page.</>
            ) : (
              <>Changes apply to every blog post.</>
            )}
          </span>
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          {page === "policies" ? (
            <StaticPagesManager key="policies" pages={staticPages} onChanged={(items) => (setStaticPages(items), setPreviewKey((k) => k + 1))} />
          ) : (
            <SectionsManager key={page} page={page} sections={sections.filter((s) => s.page === page)} categories={categories} onChanged={onSectionsChanged(page)} />
          )}
        </div>
        <Preview url={previewUrl} reloadKey={previewKey} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Live preview                                                         */
/* ------------------------------------------------------------------ */

function Preview({ url, reloadKey }: { url: string; reloadKey: number }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(600);
  const [manual, setManual] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const deviceWidth = device === "desktop" ? 1280 : 390;
  const scale = Math.min(1, boxWidth / deviceWidth);
  const height = 760;

  return (
    <aside className="min-w-0 2xl:sticky 2xl:top-40 2xl:self-start" aria-label="Live preview">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">Live preview</span>
        <code className="min-w-0 flex-1 truncate text-xs text-ink-soft">{url}</code>
        <div className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
          {(["desktop", "mobile"] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDevice(d)} className={cn("rounded-full px-2.5 py-1 capitalize", device === d ? "bg-ink text-white" : "text-ink-soft")} aria-pressed={device === d}>
              {d}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setManual((m) => m + 1)} className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-soft hover:text-ink" aria-label="Reload preview" title="Reload preview">
          <Icon name="arrow" size={14} />
        </button>
      </div>
      <div ref={box} className="overflow-hidden rounded-xl border border-line bg-surface" style={{ height: height * scale + 2 }}>
        <iframe
          key={`${url}-${reloadKey}-${manual}`}
          src={url}
          title="Page preview"
          data-testid="builder-preview"
          className="origin-top-left bg-white"
          style={{ width: deviceWidth, height, transform: `scale(${scale})`, marginLeft: device === "mobile" && boxWidth > deviceWidth ? (boxWidth - deviceWidth) / 2 : 0 }}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted">The preview reloads after each saved change.</p>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Sections of one page / template                                      */
/* ------------------------------------------------------------------ */

function SectionsManager({ page, sections, categories, onChanged }: { page: PageKey; sections: PageSection[]; categories: Category[]; onChanged: (items: PageSection[]) => void }) {
  const tpl = PAGE_TEMPLATES[page];
  const config = useMemo<CrudConfig<PageSection>>(() => {
    const catName = (slug?: string) => categories.find((c) => c.slug === slug)?.name ?? slug ?? "";
    const first = tpl.types[0];
    return {
      collection: "sections",
      title: tpl.label,
      description: "Top to bottom. Drag to reorder, click a switch to show/hide, or click a section to edit it.",
      singular: "Section",
      toggle: { isOn: (s) => s.enabled, patch: (on) => ({ enabled: on }), onLabel: "Visible", offLabel: "Hidden" },
      blank: () => ({ page, type: first, title: "", subtitle: "", enabled: true, order: 0, config: defaultConfig(first, categories) }),
      summary: (s) => {
        const info = SECTION_INFO[s.type];
        const c = s.config;
        let detail = info.help;
        if (s.type === "products") detail = [c.source === "category" ? `Category: ${catName(c.categorySlug)}` : SOURCE_LABEL[c.source ?? "bestSeller"], c.showBanner ? "with banner" : LAYOUT_LABEL[c.layout ?? "grid"], `${c.limit ?? 10} items`].join(" · ");
        else if (s.type === "category_cards") detail = (c.categorySlugs ?? []).map(catName).join(", ");
        else if (s.type === "product_main") detail = `Buy box on the ${c.buyBoxPosition === "left" ? "left" : "right"}`;
        else if (s.type === "related_products") detail = `${LAYOUT_LABEL[c.layout ?? "rail"]} · ${c.limit ?? 10} items`;
        else if (s.type === "collection_products") detail = `Default sort: ${SORT_LABEL[c.sort ?? "featured"]}`;
        else if ((s.type === "content" || s.type === "image_text") && c.blocks) detail = `${c.blocks.length} block${c.blocks.length === 1 ? "" : "s"}`;
        else if (s.type === "map" && c.mapQuery) detail = c.mapQuery;
        else if ((s.type === "warranty" || s.type === "page_hero") && c.text) detail = c.text;
        return { title: s.title || info.label, subtitle: `${info.label} · ${detail}`, icon: info.icon, image: s.type === "banner" || s.type === "product_banner" || s.type === "image_text" ? (c.image ?? "") : undefined };
      },
      Form: ({ draft, set }) => <SectionForm page={page} draft={draft} set={set} categories={categories} />,
    };
  }, [page, tpl, categories]);

  return <CrudManager initial={sections} config={config} onChanged={onChanged} hideHeader />;
}

function SectionForm({ page, draft, set, categories }: { page: PageKey; draft: PageSection; set: (patch: Partial<PageSection>) => void; categories: Category[] }) {
  const info = SECTION_INFO[draft.type];
  const c = draft.config;
  const setC = (patch: Partial<PageSection["config"]>) => set({ config: { ...c, ...patch } });
  const catName = (slug?: string) => categories.find((x) => x.slug === slug)?.name ?? slug ?? "";
  const t = draft.type;

  return (
    <>
      {!draft.id ? (
        <Select
          label="Section type"
          value={draft.type}
          onChange={(type) => set({ type, config: defaultConfig(type, categories) })}
          options={PAGE_TEMPLATES[page].types.map((x) => ({ value: x, label: SECTION_INFO[x].label }))}
          hint={info.help}
        />
      ) : (
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Icon name={info.icon} size={18} className="text-brand" /> {info.label}
          </p>
          <p className="mt-1 text-xs text-muted">{info.help}</p>
        </div>
      )}
      {info.editAt && (
        <Link href={info.editAt.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
          {info.editAt.label} <Icon name="arrow" size={14} />
        </Link>
      )}

      <TextInput
        label={t === "page_hero" ? "Page title" : "Heading"}
        value={draft.title}
        onChange={(v) => set({ title: v })}
        placeholder={t === "page_hero" ? "Defaults to the page name" : info.label}
        hint={NO_HEADING.includes(t) && t !== "page_hero" ? "Shown only in this list." : undefined}
      />
      {!NO_HEADING.includes(t) && <TextInput label="Subheading" value={draft.subtitle} onChange={(v) => set({ subtitle: v })} />}

      {t === "page_hero" && (
        <>
          <TextInput label="Subtitle" value={c.text} onChange={(v) => setC({ text: v })} />
          <ImageField label="Background image (optional)" value={c.image} onChange={(v) => setC({ image: v })} aspect="aspect-[16/5]" hint="Wide image; text is shown on top with a dark overlay." />
        </>
      )}

      {t === "products" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Show" value={c.source ?? "bestSeller"} onChange={(source) => setC({ source })} options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value: value as keyof typeof SOURCE_LABEL, label }))} />
            {c.source === "category" && (
              <Select
                label="Category"
                value={c.categorySlug ?? ""}
                onChange={(categorySlug) => setC({ categorySlug, viewAllHref: c.viewAllHref || `/collections/${categorySlug}` })}
                options={[{ value: "", label: "Choose…" }, ...categories.map((cat) => ({ value: cat.slug, label: `${cat.group === "sub" ? "— " : ""}${cat.name}` }))]}
              />
            )}
            <Select label="Layout" value={c.layout ?? "grid"} onChange={(layout) => setC({ layout })} options={Object.entries(LAYOUT_LABEL).map(([value, label]) => ({ value: value as keyof typeof LAYOUT_LABEL, label }))} />
            <TextInput label="Max products" type="number" min={1} max={48} value={c.limit ?? 10} onChange={(v) => setC({ limit: Number(v) })} />
          </div>
          <TextInput label='"View all" link' value={c.viewAllHref} onChange={(v) => setC({ viewAllHref: v })} placeholder="/collections/kitchen-appliances" hint="Leave empty to hide the link." />
          <Toggle label="Show the feature banner beside the products" hint="Uses the banner set in Hero & Promo Bar." checked={Boolean(c.showBanner)} onChange={(v) => setC({ showBanner: v })} />
        </>
      )}

      {(t === "banner" || t === "product_banner") && (
        <>
          {t === "product_banner" && <p className="rounded-md bg-surface px-3 py-2 text-xs text-ink-soft">Shown on every product page. A product with its own banner (Products → Page overrides) shows that one instead.</p>}
          <ImageField label="Banner image" value={c.image} onChange={(v) => setC({ image: v })} hint="Wide image, e.g. 1280 × 300 px." aspect="aspect-[16/4]" />
          <ImageField label="Mobile image (optional)" value={c.mobileImage} onChange={(v) => setC({ mobileImage: v })} aspect="aspect-[3/2]" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Link" value={c.href} onChange={(v) => setC({ href: v })} placeholder="/collections/sale" />
            <TextInput label="Alt text" value={c.alt} onChange={(v) => setC({ alt: v })} />
          </div>
        </>
      )}

      {t === "category_cards" && (
        <div>
          <span className="field-label">Categories (in order)</span>
          <ul className="space-y-1.5">
            {(c.categorySlugs ?? []).map((slug, i, list) => (
              <li key={slug} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
                <span className="flex-1 font-medium">{catName(slug)}</span>
                <button type="button" disabled={i === 0} onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setC({ categorySlugs: n }); }} className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-surface disabled:opacity-30" aria-label="Move up">
                  <Icon name="chevron-up" size={14} />
                </button>
                <button type="button" disabled={i === list.length - 1} onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setC({ categorySlugs: n }); }} className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-surface disabled:opacity-30" aria-label="Move down">
                  <Icon name="chevron-down" size={14} />
                </button>
                <button type="button" onClick={() => setC({ categorySlugs: list.filter((x) => x !== slug) })} className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove">
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
          <select value="" onChange={(e) => e.target.value && setC({ categorySlugs: [...(c.categorySlugs ?? []), e.target.value] })} className="field-input mt-2" aria-label="Add a category">
            <option value="">+ Add a category…</option>
            {categories.filter((cat) => !(c.categorySlugs ?? []).includes(cat.slug)).map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
          <p className="field-hint">4 or 8 look best.</p>
        </div>
      )}

      {t === "rich_text" && (
        <label className="block">
          <span className="field-label">Text</span>
          <textarea rows={6} value={c.body ?? ""} onChange={(e) => setC({ body: e.target.value })} className="field-input font-mono" />
          <span className="field-hint block">Simple formatting: **bold**, [link](/shop), blank line for a new paragraph.</span>
        </label>
      )}

      {t === "content" && <BlocksEditor blocks={c.blocks ?? []} onChange={(blocks) => setC({ blocks })} />}

      {t === "image_text" && (
        <>
          <ImageField label="Image" value={c.image} onChange={(v) => setC({ image: v })} aspect="aspect-[4/3]" />
          <TextInput label="Image alt text" value={c.alt} onChange={(v) => setC({ alt: v })} />
          <Select label="Image position" value={c.imageSide ?? "left"} onChange={(imageSide) => setC({ imageSide })} options={[{ value: "left", label: "Image on the left" }, { value: "right", label: "Image on the right" }]} />
          <BlocksEditor label="Text" blocks={c.blocks ?? []} onChange={(blocks) => setC({ blocks })} />
        </>
      )}

      {t === "product_main" && (
        <Select
          label="Buy box position"
          value={c.buyBoxPosition ?? "right"}
          onChange={(buyBoxPosition) => setC({ buyBoxPosition })}
          options={[
            { value: "right", label: "Gallery left, buy box right (default)" },
            { value: "left", label: "Buy box left, gallery right" },
          ]}
          hint="On phones the gallery is always first."
        />
      )}

      {t === "trust_badges" && <TrustItemsEditor items={c.items ?? []} onChange={(items) => setC({ items })} />}

      {t === "warranty" && (
        <label className="block">
          <span className="field-label">Warranty message</span>
          <textarea rows={4} value={c.text ?? ""} onChange={(e) => setC({ text: e.target.value })} className="field-input" />
          <span className="field-hint block">Shown on every product. A product can replace it in Products → Page overrides.</span>
        </label>
      )}

      {(t === "related_products" || t === "related_posts" || t === "guides" || t === "reviews" || t === "community") && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Max items" type="number" min={1} max={24} value={c.limit ?? (t === "related_products" ? 10 : 3)} onChange={(v) => setC({ limit: Number(v) })} />
          {t === "related_products" && (
            <Select label="Layout" value={c.layout === "grid" ? "grid" : "rail"} onChange={(layout) => setC({ layout })} options={[{ value: "rail", label: "Scrolling row" }, { value: "grid", label: "Grid" }]} />
          )}
        </div>
      )}

      {t === "collection_header" && <Toggle label="Show the category image" checked={c.showImage !== false} onChange={(v) => setC({ showImage: v })} />}
      {t === "collection_products" && (
        <Select label="Default sort" value={c.sort ?? "featured"} onChange={(sort) => setC({ sort })} options={Object.entries(SORT_LABEL).map(([value, label]) => ({ value: value as keyof typeof SORT_LABEL, label }))} />
      )}

      {t === "contact_details" && (
        <Link href="/admin/settings" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
          Edit phones, email & address in Site & Checkout <Icon name="arrow" size={14} />
        </Link>
      )}
      {t === "contact_form" && (
        <>
          <Toggle label="Ask for a phone number" checked={c.askPhone !== false} onChange={(v) => setC({ askPhone: v })} />
          <Toggle label="Ask for an email address" checked={c.askEmail !== false} onChange={(v) => setC({ askEmail: v })} />
          <Link href="/admin/messages" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
            Read messages <Icon name="arrow" size={14} />
          </Link>
        </>
      )}
      {t === "map" && <TextInput label="Map location" value={c.mapQuery} onChange={(v) => setC({ mapQuery: v })} placeholder="Korangi, Karachi" hint="An address or place name, as you'd type it into Google Maps. Empty = the store address." />}

      {t === "post_header" && (
        <>
          <Toggle label="Show the cover image" checked={c.showCover !== false} onChange={(v) => setC({ showCover: v })} />
          <Toggle label="Show the date" checked={c.showDate !== false} onChange={(v) => setC({ showDate: v })} />
        </>
      )}

      <Toggle label="Visible" checked={draft.enabled} onChange={(v) => set({ enabled: v })} />
    </>
  );
}

function TrustItemsEditor({ items, onChange }: { items: { icon: string; title: string; text: string }[]; onChange: (items: { icon: string; title: string; text: string }[]) => void }) {
  const update = (i: number, patch: Partial<(typeof items)[number]>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div>
      <span className="field-label">Badges</span>
      {items.length === 0 && <p className="mb-2 rounded-md bg-surface px-3 py-2 text-xs text-ink-soft">Empty = use the service highlights from Site & Checkout.</p>}
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="grid gap-2 rounded-lg border border-line p-2 sm:grid-cols-[110px_1fr_1fr_auto]">
            <select value={it.icon} onChange={(e) => update(i, { icon: e.target.value })} className="field-input" aria-label="Icon">
              {TRUST_ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
            <input value={it.title} onChange={(e) => update(i, { title: e.target.value })} className="field-input" placeholder="Title" aria-label="Badge title" />
            <input value={it.text} onChange={(e) => update(i, { text: e.target.value })} className="field-input" placeholder="Short text" aria-label="Badge text" />
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid h-9 w-9 place-items-center rounded text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove badge">
              <Icon name="trash" size={14} />
            </button>
          </li>
        ))}
      </ul>
      {items.length < 6 && (
        <button type="button" onClick={() => onChange([...items, { icon: "shield", title: "", text: "" }])} className="btn-outline mt-2">
          <Icon name="plus" size={14} /> Add badge
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Policy / static pages                                                */
/* ------------------------------------------------------------------ */

function StaticPagesManager({ pages, onChanged }: { pages: StaticPage[]; onChanged: (items: StaticPage[]) => void }) {
  const config = useMemo<CrudConfig<StaticPage>>(
    () => ({
      collection: "pages",
      title: "Policy Pages",
      description: "Shipping, Refund, Warranty, Privacy, Terms… Each page is served at /policies/<address>.",
      singular: "Page",
      toggle: { isOn: (p) => p.status === "published", patch: (on) => ({ status: on ? "published" : "draft" }), onLabel: "Published", offLabel: "Draft" },
      blank: () => ({ slug: "", title: "", description: "", blocks: [{ id: "blk-new", type: "paragraph", text: "" }], status: "published", updatedAt: "", order: 0 }),
      summary: (p) => ({ title: p.title, subtitle: `/policies/${p.slug} · ${p.blocks.length} blocks · updated ${p.updatedAt ? new Date(p.updatedAt).toLocaleDateString("en-PK") : "—"}`, icon: "book" }),
      Form: ({ draft, set }) => (
        <>
          <TextInput label="Title" value={draft.title} onChange={(v) => set({ title: v })} placeholder="Warranty Policy" />
          <TextInput label="Address" value={draft.slug} onChange={(v) => set({ slug: v })} placeholder="warranty-policy" hint={`Page URL: /policies/${draft.slug || "…"} (empty = made from the title). Changing it breaks old links.`} />
          <TextInput label="Short description" value={draft.description} onChange={(v) => set({ description: v })} hint="Shown under the title and in Google results." />
          <BlocksEditor blocks={draft.blocks} onChange={(blocks) => set({ blocks })} />
          <Toggle label="Published" hint="Drafts return 404 on the storefront." checked={draft.status === "published"} onChange={(v) => set({ status: v ? "published" : "draft" })} />
        </>
      ),
    }),
    [],
  );
  return <CrudManager initial={pages} config={config} onChanged={onChanged} hideHeader />;
}
