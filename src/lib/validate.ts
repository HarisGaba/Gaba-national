import {
  CATEGORY_ICONS,
  PAYMENT_METHODS,
  SECTION_TYPES,
  type Category,
  type CheckoutSettings,
  type GenericCollection,
  type PageSection,
  PAGE_KEYS,
  type PageKey,
  type ContentBlock,
  type StaticPage,
  type ContactMessage,
  type ProductOverrides,
  type Testimonial,
  type CollectionKey,
  type Collections,
  type Faq,
  type HeroSlide,
  type Post,
  type Product,
  type SiteSettings,
} from "@/types/catalog";
import { StoreError } from "@/lib/store/types";
import { extractModel, slugify, uid } from "@/lib/utils";
import { PAGE_TEMPLATES } from "@/lib/page-templates";

/*
 * Each normalizer takes untrusted JSON from the admin API and returns a clean
 * entity or throws StoreError with a message the admin UI can show.
 */

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");
const optStr = (v: unknown, max = 5000) => str(v, max) || undefined;
const bool = (v: unknown) => v === true || v === "true" || v === "on";
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strList = (v: unknown) => arr(v).map((x) => str(x, 500)).filter(Boolean);
const int = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : fallback;
};
function money(v: unknown, field: string, required: boolean): number | null {
  if (v === null || v === undefined || v === "") {
    if (required) throw new StoreError(`${field} is required`);
    return null;
  }
  const n = Number(String(v).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n) || n < 0) throw new StoreError(`${field} must be a positive number`);
  return Math.round(n * 100) / 100;
}
function required(v: string, field: string) {
  if (!v) throw new StoreError(`${field} is required`);
  return v;
}
const safeHref = (v: string) => (/^(https?:\/\/|\/|#|mailto:|tel:)/i.test(v) ? v : v ? `/${v.replace(/^\/+/, "")}` : "");
const safeUrl = (v: string) => (/^(https?:\/\/|\/)/i.test(v) ? v : "");
const HEX = /^#[0-9a-f]{3,8}$/i;

export function normalizeProduct(input: unknown, existing?: Product | null): Product {
  const r = obj(input);
  const title = required(str(r.title, 300), "Title");
  const handle = slugify(str(r.handle) || title);
  const price = money(r.price, "Price", true)!;
  let compareAtPrice = money(r.compareAtPrice, "Original price", false);
  if (compareAtPrice !== null && compareAtPrice <= price) compareAtPrice = null;
  const now = new Date().toISOString();
  const flags = obj(r.flags);
  const stock = r.stock === null || r.stock === undefined || r.stock === "" ? null : Math.max(0, int(r.stock));
  // A tracked stock of 0 always means sold out.
  const available = (r.available === undefined ? true : bool(r.available)) && stock !== 0;
  let variants: Product["variants"];
  if (Array.isArray(r.variants)) {
    // Variants edited in the admin form (e.g. colours with their own price).
    variants = r.variants.map((raw, i) => {
      const v = obj(raw);
      const title = required(str(v.title, 60), `Option ${i + 1} name`);
      const vPrice = money(v.price, `Price for ${title}`, false) ?? price;
      let vCompare = money(v.compareAtPrice, `Original price for ${title}`, false);
      if (vCompare !== null && vCompare <= vPrice) vCompare = null;
      const keep = existing?.variants.find((x) => x.id === str(v.id));
      return {
        id: keep?.id ?? uid("var"),
        title,
        sku: str(v.sku, 60) || null,
        price: vPrice,
        compareAtPrice: vCompare,
        available: available && (v.available === undefined ? true : bool(v.available)),
        options: [title],
        imageSrc: optStr(safeUrl(str(v.imageSrc, 1000))) ?? keep?.imageSrc ?? null,
      };
    });
    // Switching the product back to "in stock" re-enables options that were only off because of it.
    if (available && variants.length && variants.every((v) => !v.available)) variants.forEach((v) => (v.available = true));
    const titles = variants.map((v) => v.title.toLowerCase());
    if (new Set(titles).size !== titles.length) throw new StoreError("Each option needs a different name");
  } else {
    // No variant edits sent: carry product-level price/stock edits through to single-price variants.
    variants = (existing?.variants ?? []).map((v) => {
      const next = { ...v };
      if (existing && price !== existing.price && v.price === existing.price) next.price = price;
      if (existing && compareAtPrice !== existing.compareAtPrice && v.compareAtPrice === existing.compareAtPrice) next.compareAtPrice = compareAtPrice;
      if (!available) next.available = false;
      return next;
    });
    if (available && variants.length && variants.every((v) => !v.available)) variants.forEach((v) => (v.available = true));
  }
  const optionName = str(r.optionName, 40) || existing?.options[0]?.name || "Color";
  const options = variants.length > 1 ? [{ name: optionName, values: variants.map((v) => v.title) }] : [];
  // Cards show the cheapest option.
  let shownPrice = price;
  let shownCompare = compareAtPrice;
  if (variants.length > 1) {
    const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a));
    shownPrice = cheapest.price;
    shownCompare = cheapest.compareAtPrice;
  }
  return {
    id: existing?.id ?? (str(r.id) || uid("prod")),
    handle,
    title,
    model: str(r.model, 80) || extractModel(title),
    vendor: str(r.vendor, 120) || "Sind Radio House",
    productType: str(r.productType, 120) || null,
    categories: strList(r.categories),
    price: shownPrice,
    compareAtPrice: shownCompare,
    images: arr(r.images)
      .map((i) => {
        const o = obj(i);
        return { src: safeUrl(str(o.src, 1000)), alt: str(o.alt, 300) || title, width: int(o.width) || undefined, height: int(o.height) || undefined };
      })
      .filter((i) => i.src),
    description: str(r.description, 20000) || null,
    specs: arr(r.specs)
      .map((s) => ({ label: str(obj(s).label, 80), value: str(obj(s).value, 300) }))
      .filter((s) => s.label && s.value),
    swatches: arr(r.swatches)
      .map((s) => ({ name: str(obj(s).name, 60), hex: str(obj(s).hex, 9) }))
      .filter((s) => s.name && HEX.test(s.hex)),
    options,
    variants,
    tags: strList(r.tags),
    available,
    stock,
    seoTitle: optStr(r.seoTitle, 70),
    seoDescription: optStr(r.seoDescription, 170),
    overrides: normalizeOverrides(r.overrides),
    flags: { bestSeller: bool(flags.bestSeller), featured: bool(flags.featured), newArrival: bool(flags.newArrival) },
    status: r.status === "draft" ? "draft" : "active",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export function normalizeCategory(input: unknown, existing?: Category | null): Category {
  const r = obj(input);
  const name = required(str(r.name, 80), "Name");
  const slug = slugify(str(r.slug) || name);
  const icon = CATEGORY_ICONS.includes(r.icon as never) ? (r.icon as Category["icon"]) : "household";
  const group = r.group === "sub" ? "sub" : "main";
  return {
    id: existing?.id ?? (str(r.id) || `cat-${slug}`),
    slug,
    name,
    group,
    parent: group === "sub" ? optStr(r.parent, 80) : undefined,
    icon,
    image: optStr(safeUrl(str(r.image, 1000))),
    blurb: optStr(r.blurb, 200),
    order: existing?.order ?? int(r.order, 9999),
  };
}

export function normalizeHero(input: unknown, existing?: HeroSlide | null): HeroSlide {
  const r = obj(input);
  const imageDesktop = safeUrl(str(r.imageDesktop, 1000));
  if (!imageDesktop) throw new StoreError("Banner image is required");
  return {
    id: existing?.id ?? (str(r.id) || uid("hero")),
    title: str(r.title, 120),
    subtitle: str(r.subtitle, 240),
    ctaLabel: str(r.ctaLabel, 40),
    ctaHref: safeHref(str(r.ctaHref, 500)) || "/shop",
    imageDesktop,
    imageMobile: optStr(safeUrl(str(r.imageMobile, 1000))),
    showText: bool(r.showText),
    status: r.status === "draft" ? "draft" : "active",
    order: existing?.order ?? int(r.order, 9999),
  };
}

export function normalizePost(input: unknown, existing?: Post | null): Post {
  const r = obj(input);
  const title = required(str(r.title, 200), "Title");
  const externalUrl = optStr(safeUrl(str(r.externalUrl, 1000)));
  const body = str(r.body, 50000);
  if (!externalUrl && !body) throw new StoreError("Add either an article body or an external link");
  const date = str(r.publishedAt, 40);
  return {
    id: existing?.id ?? (str(r.id) || uid("post")),
    slug: slugify(str(r.slug) || title),
    title,
    excerpt: str(r.excerpt, 400),
    cover: optStr(safeUrl(str(r.cover, 1000))),
    body,
    externalUrl,
    status: r.status === "draft" ? "draft" : "published",
    publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : new Date().toISOString(),
    order: existing?.order ?? int(r.order, 9999),
  };
}

export function normalizeFaq(input: unknown, existing?: Faq | null): Faq {
  const r = obj(input);
  return {
    id: existing?.id ?? (str(r.id) || uid("faq")),
    question: required(str(r.question, 300), "Question"),
    answer: required(str(r.answer, 4000), "Answer"),
    status: r.status === "draft" ? "draft" : "published",
    order: existing?.order ?? int(r.order, 9999),
  };
}

export function normalizeSettings(input: unknown): SiteSettings {
  const r = obj(input);
  const brand = obj(r.brand);
  const contact = obj(r.contact);
  const footer = obj(r.footer);
  const newsletter = obj(r.newsletter);
  const seo = obj(r.seo);
  const color = str(brand.primaryColor, 9);
  const platforms = ["facebook", "instagram", "linkedin", "youtube", "tiktok", "x"] as const;
  return {
    brand: {
      name: required(str(brand.name, 80), "Brand name"),
      shortName: str(brand.shortName, 20),
      tagline: str(brand.tagline, 200),
      logo: safeUrl(str(brand.logo, 1000)),
      primaryColor: HEX.test(color) ? color : "#1f3c99",
    },
    announcements: strList(r.announcements).slice(0, 10),
    usps: arr(r.usps)
      .map((u) => ({ title: str(obj(u).title, 60), text: str(obj(u).text, 120) }))
      .filter((u) => u.title)
      .slice(0, 6),
    contact: {
      address: str(contact.address, 400),
      phones: strList(contact.phones).slice(0, 6),
      email: str(contact.email, 200),
      whatsapp: str(contact.whatsapp, 40),
      hours: str(contact.hours, 120),
    },
    socials: arr(r.socials)
      .map((s) => ({ platform: obj(s).platform as (typeof platforms)[number], url: safeUrl(str(obj(s).url, 500)) }))
      .filter((s) => platforms.includes(s.platform) && s.url),
    footer: {
      about: str(footer.about, 1000),
      columns: arr(footer.columns)
        .map((c) => ({
          title: str(obj(c).title, 60),
          links: arr(obj(c).links)
            .map((l) => ({ label: str(obj(l).label, 80), href: safeHref(str(obj(l).href, 500)) }))
            .filter((l) => l.label && l.href),
        }))
        .filter((c) => c.title)
        .slice(0, 4),
      copyright: str(footer.copyright, 200),
      paymentBadges: strList(footer.paymentBadges).slice(0, 8),
    },
    newsletter: { title: str(newsletter.title, 100), text: str(newsletter.text, 300) },
    brands: arr(r.brands)
      .map((b) => {
        const o = obj(b);
        const name = str(o.name, 60);
        const hex = str(o.color, 9);
        return {
          slug: slugify(str(o.slug, 60) || name),
          name,
          logo: optStr(safeUrl(str(o.logo, 1000))),
          color: HEX.test(hex) ? hex : "#1f3c99",
          tagline: optStr(o.tagline, 160),
        };
      })
      .filter((b) => b.name && b.slug)
      .filter((b, i, all) => all.findIndex((x) => x.slug === b.slug) === i)
      .slice(0, 40),
    featureBanner: safeUrl(str(obj(r.featureBanner).image, 1000))
      ? {
          image: safeUrl(str(obj(r.featureBanner).image, 1000)),
          href: safeHref(str(obj(r.featureBanner).href, 500)) || "/shop",
          alt: str(obj(r.featureBanner).alt, 200),
        }
      : undefined,
    seo: { title: str(seo.title, 120), description: str(seo.description, 300) },
    checkout: normalizeCheckout(r.checkout),
    tracking: normalizeTracking(r.tracking),
    courier: normalizeCourier(r.courier),
    analytics: {
      abandonAfterMinutes: Math.min(24 * 60, Math.max(10, int(obj(r.analytics).abandonAfterMinutes, 45))),
      retentionDays: Math.min(730, Math.max(7, int(obj(r.analytics).retentionDays, 180))),
    },
    pages: arr(r.pages)
      .map((p) => ({ slug: slugify(str(obj(p).slug, 80) || str(obj(p).title, 80)), title: str(obj(p).title, 120), body: str(obj(p).body, 50000) }))
      .filter((p) => p.slug && p.title)
      .filter((p, i, all) => all.findIndex((x) => x.slug === p.slug) === i)
      .slice(0, 30),
  };
}

const PAYMENT_LABELS = { cod: "Cash on Delivery", bank_transfer: "Bank Transfer", card: "Debit / Credit Card" } as const;

export function normalizeCheckout(input: unknown): CheckoutSettings {
  const r = obj(input);
  const payments = obj(r.payments);
  const prefix = str(r.orderPrefix, 8).toUpperCase().replace(/[^A-Z0-9]/g, "") || "SRH";
  const freeOver = money(r.freeShippingOver, "Free delivery threshold", false);
  const result: CheckoutSettings = {
    orderPrefix: prefix,
    shippingFee: money(r.shippingFee, "Delivery fee", false) ?? 0,
    freeShippingOver: freeOver && freeOver > 0 ? freeOver : null,
    payments: Object.fromEntries(
      PAYMENT_METHODS.map((m) => {
        const p = obj(payments[m]);
        return [m, { enabled: p.enabled === undefined ? m === "cod" : bool(p.enabled), label: str(p.label, 60) || PAYMENT_LABELS[m], instructions: str(p.instructions, 1000) }];
      }),
    ) as CheckoutSettings["payments"],
    coupons: arr(r.coupons)
      .map((c) => {
        const o = obj(c);
        const type: "percent" | "fixed" = o.type === "fixed" ? "fixed" : "percent";
        const value = Math.max(0, Number(o.value) || 0);
        return {
          code: str(o.code, 30).toUpperCase().replace(/\s+/g, ""),
          type,
          value: type === "percent" ? Math.min(90, value) : value,
          minSubtotal: Math.max(0, Number(o.minSubtotal) || 0),
          active: o.active === undefined ? true : bool(o.active),
        };
      })
      .filter((c) => c.code && c.value > 0)
      .slice(0, 50),
  };
  if (!PAYMENT_METHODS.some((m) => result.payments[m].enabled)) throw new StoreError("Enable at least one payment method");
  return result;
}

export function normalizeSection(input: unknown, existing?: PageSection | null): PageSection {
  const r = obj(input);
  const c = obj(r.config);
  const type = existing?.type ?? (SECTION_TYPES.includes(r.type as never) ? (r.type as PageSection["type"]) : null);
  if (!type) throw new StoreError("Choose a section type");
  const config: PageSection["config"] = {};
  if (type === "products") {
    const sources = ["bestSeller", "featured", "newArrival", "onSale", "category"] as const;
    config.source = sources.includes(c.source as never) ? (c.source as (typeof sources)[number]) : "bestSeller";
    if (config.source === "category") {
      config.categorySlug = required(str(c.categorySlug, 80), "Category");
    }
    config.layout = c.layout === "rail" || c.layout === "tabs" ? c.layout : "grid";
    config.limit = Math.min(48, Math.max(1, int(c.limit, 10)));
    config.showBanner = bool(c.showBanner);
    config.viewAllHref = safeHref(str(c.viewAllHref, 300));
  }
  if (type === "brands") config.limit = Math.min(40, Math.max(1, int(c.limit, 12)));
  if (type === "guides") config.limit = Math.min(12, Math.max(1, int(c.limit, 3)));
  if (type === "category_cards") {
    config.categorySlugs = strList(c.categorySlugs).slice(0, 12);
    if (!config.categorySlugs.length) throw new StoreError("Pick at least one category");
  }
  if (type === "reviews" || type === "community") config.limit = Math.min(24, Math.max(1, int(c.limit, 8)));
  if (type === "rich_text") config.body = str(c.body, 20000);
  if (type === "banner") {
    config.image = safeUrl(str(c.image, 1000));
    if (!config.image) throw new StoreError("Banner image is required");
    config.mobileImage = optStr(safeUrl(str(c.mobileImage, 1000)));
    config.href = safeHref(str(c.href, 500)) || "/shop";
    config.alt = str(c.alt, 200);
  }
  // ----- template & content sections -----
  if (type === "page_hero") {
    config.image = optStr(safeUrl(str(c.image, 1000)));
    config.text = str(c.text, 400);
  }
  if (type === "content") config.blocks = normalizeBlocks(c.blocks);
  if (type === "image_text") {
    config.image = safeUrl(str(c.image, 1000));
    if (!config.image) throw new StoreError("Choose an image");
    config.imageSide = c.imageSide === "right" ? "right" : "left";
    config.blocks = normalizeBlocks(c.blocks);
  }
  if (type === "product_main") config.buyBoxPosition = c.buyBoxPosition === "left" ? "left" : "right";
  if (type === "trust_badges") {
    config.items = arr(c.items)
      .map((i) => ({ icon: str(obj(i).icon, 30) || "shield", title: str(obj(i).title, 60), text: str(obj(i).text, 120) }))
      .filter((i) => i.title)
      .slice(0, 6);
  }
  if (type === "warranty") config.text = str(c.text, 600);
  if (type === "product_banner") {
    config.image = optStr(safeUrl(str(c.image, 1000)));
    config.mobileImage = optStr(safeUrl(str(c.mobileImage, 1000)));
    config.href = safeHref(str(c.href, 500)) || "/shop";
    config.alt = str(c.alt, 200);
  }
  if (type === "related_products" || type === "related_posts") {
    config.limit = Math.min(24, Math.max(1, int(c.limit, type === "related_posts" ? 3 : 10)));
    config.layout = c.layout === "grid" ? "grid" : "rail";
  }
  if (type === "collection_header") config.showImage = c.showImage === undefined ? true : bool(c.showImage);
  if (type === "collection_products") {
    const sorts = ["featured", "price-asc", "price-desc", "newest", "name"] as const;
    config.sort = sorts.includes(c.sort as never) ? (c.sort as (typeof sorts)[number]) : "featured";
  }
  if (type === "contact_form") {
    config.askEmail = c.askEmail === undefined ? true : bool(c.askEmail);
    config.askPhone = c.askPhone === undefined ? true : bool(c.askPhone);
  }
  if (type === "map") config.mapQuery = str(c.mapQuery, 200);
  if (type === "post_header") {
    config.showCover = c.showCover === undefined ? true : bool(c.showCover);
    config.showDate = c.showDate === undefined ? true : bool(c.showDate);
  }
  const page = existing?.page ?? (PAGE_KEYS.includes(r.page as never) ? (r.page as PageKey) : "home");
  if (!existing && !PAGE_TEMPLATES[page].types.includes(type)) throw new StoreError(`"${type}" sections can't be added to the ${PAGE_TEMPLATES[page].label}`);
  return {
    id: existing?.id ?? (str(r.id) || uid("sec")),
    page,
    type,
    title: str(r.title, 120),
    subtitle: str(r.subtitle, 240),
    enabled: r.enabled === undefined ? true : bool(r.enabled),
    order: existing?.order ?? int(r.order, 9999),
    config,
  };
}

type Normalizer<K extends CollectionKey> = (input: unknown, existing?: Collections[K] | null) => Collections[K];
export const normalizers: { [K in Exclude<GenericCollection, "subscribers">]: Normalizer<K> } = {
  products: normalizeProduct,
  categories: normalizeCategory,
  hero: normalizeHero,
  posts: normalizePost,
  faqs: normalizeFaq,
  sections: normalizeSection,
  testimonials: normalizeTestimonial,
  pages: normalizeStaticPage,
  messages: normalizeMessage,
};

export function normalizeTestimonial(input: unknown, existing?: Testimonial | null): Testimonial {
  const r = obj(input);
  return {
    id: existing?.id ?? (str(r.id) || uid("review")),
    name: required(str(r.name, 80), "Customer name"),
    city: str(r.city, 60),
    quote: required(str(r.quote, 1200), "Review text"),
    rating: Math.min(5, Math.max(1, int(r.rating, 5))),
    image: optStr(safeUrl(str(r.image, 1000))),
    videoUrl: optStr(/^https:\/\//i.test(str(r.videoUrl, 500)) ? str(r.videoUrl, 500) : ""),
    productHandle: optStr(slugify(str(r.productHandle, 120))),
    status: r.status === "draft" ? "draft" : "published",
    order: existing?.order ?? int(r.order, 9999),
  };
}

/** Uniqueness checks that need the whole collection. */
export function assertUnique<K extends CollectionKey>(key: K, item: Collections[K], all: Collections[K][]) {
  const field = key === "products" ? "handle" : key === "categories" || key === "posts" || key === "pages" ? "slug" : null;
  if (!field) return;
  const value = (item as unknown as Raw)[field];
  if (all.some((other) => other.id !== item.id && (other as unknown as Raw)[field] === value)) {
    throw new StoreError(`Another item already uses the ${field === "handle" ? "URL handle" : "slug"} "${String(value)}"`, 409);
  }
}

export function normalizeTracking(input: unknown): SiteSettings["tracking"] {
  const id = str(obj(input).facebookPixelId, 30).replace(/\s/g, "");
  if (id && !/^\d{10,20}$/.test(id)) throw new StoreError("Facebook Pixel ID should be 10–20 digits (find it in Meta Events Manager)");
  return { facebookPixelId: id };
}

export const MASKED_SECRET = "••••••••";

export function normalizeCourier(input: unknown, existing?: SiteSettings["courier"]): SiteSettings["courier"] {
  const l = obj(obj(input).leopards);
  const prev = existing?.leopards;
  const password = str(l.apiPassword, 200);
  return {
    leopards: {
      mode: l.mode === "live" ? "live" : "mock",
      apiKey: str(l.apiKey, 200),
      // The admin UI only ever sees a mask; keep the stored password unless a new one is typed.
      apiPassword: password === MASKED_SECRET ? (prev?.apiPassword ?? "") : password,
      baseUrl: safeUrl(str(l.baseUrl, 300)) || "https://merchantapi.leopardscourier.com/api/",
      originCity: str(l.originCity, 40) || "self",
      shipperName: str(l.shipperName, 120),
      shipperPhone: str(l.shipperPhone, 40),
      shipperEmail: str(l.shipperEmail, 120),
      shipperAddress: str(l.shipperAddress, 300),
      trackingUrlTemplate: safeUrl(str(l.trackingUrlTemplate, 300)) || "https://www.leopardscourier.com/leopards-tracking?cn={cn}",
      defaultWeightGrams: Math.min(100_000, Math.max(1, int(l.defaultWeightGrams, 1000))),
    },
  };
}

const BLOCK_TYPES = ["heading", "paragraph", "list", "image", "callout", "button", "divider"] as const;

/** Clean a list of rich-content blocks (static pages and "content" sections). */
export function normalizeBlocks(input: unknown): ContentBlock[] {
  return arr(input)
    .slice(0, 200)
    .map((raw): ContentBlock | null => {
      const b = obj(raw);
      const type = BLOCK_TYPES.includes(b.type as never) ? (b.type as ContentBlock["type"]) : null;
      if (!type) return null;
      const id = str(b.id, 40) || uid("blk");
      switch (type) {
        case "heading":
          return { id, type, text: str(b.text, 200), level: b.level === 3 ? 3 : 2 };
        case "paragraph":
          return { id, type, text: str(b.text, 10000) };
        case "list":
          return { id, type, items: strList(b.items).slice(0, 100), ordered: bool(b.ordered) };
        case "image": {
          const src = safeUrl(str(b.src, 1000));
          return src ? { id, type, src, alt: str(b.alt, 200), caption: str(b.caption, 300) } : null;
        }
        case "callout":
          return { id, type, text: str(b.text, 2000), tone: b.tone === "warning" || b.tone === "success" ? b.tone : "info" };
        case "button":
          return { id, type, text: str(b.text, 60) || "Learn more", href: safeHref(str(b.href, 500)) || "/" };
        default:
          return { id, type: "divider" };
      }
    })
    .filter((b): b is ContentBlock => b !== null && (b.type !== "heading" && b.type !== "paragraph" ? true : Boolean(b.text)) && (b.type !== "list" || Boolean(b.items?.length)));
}

export function normalizeStaticPage(input: unknown, existing?: StaticPage | null): StaticPage {
  const r = obj(input);
  const title = required(str(r.title, 120), "Title");
  return {
    id: existing?.id ?? (str(r.id) || uid("page")),
    slug: slugify(str(r.slug) || title),
    title,
    description: str(r.description, 300),
    blocks: normalizeBlocks(r.blocks),
    status: r.status === "draft" ? "draft" : "published",
    updatedAt: new Date().toISOString(),
    order: existing?.order ?? int(r.order, 9999),
  };
}

/** Admins can only mark contact messages read/new; messages are created by the public form. */
export function normalizeMessage(input: unknown, existing?: ContactMessage | null): ContactMessage {
  if (!existing) throw new StoreError("Messages are created by the contact form", 405);
  const r = obj(input);
  return { ...existing, status: r.status === "read" ? "read" : "new" };
}

export function normalizeOverrides(input: unknown): ProductOverrides | undefined {
  const r = obj(input);
  const badge = str(r.badge, 40);
  const b = obj(r.banner);
  const image = safeUrl(str(b.image, 1000));
  const warrantyText = str(r.warrantyText, 600);
  const out: ProductOverrides = {};
  if (badge) out.badge = badge;
  if (image) out.banner = { image, href: safeHref(str(b.href, 500)) || "", alt: str(b.alt, 200) };
  if (warrantyText) out.warrantyText = warrantyText;
  return Object.keys(out).length ? out : undefined;
}
