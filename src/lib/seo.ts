import type { Metadata } from "next";
import type { Category, Faq, Post, Product, SiteSettings } from "@/types/catalog";

/** Absolute site origin for canonical URLs, sitemap, structured data and OpenGraph. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://gabanational.net" : "http://localhost:3000")).replace(/\/$/, "");

export const absolute = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE_URL}${src.startsWith("/") ? "" : "/"}${src}`);

/** Share image for pages without a picture of their own (1200 × 630). */
export const DEFAULT_OG_IMAGE = "/brand/gaba-national-share.png";

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

const clip = (text: string, max = 155) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 3).replace(/\s+\S*$/, "")}…` : t;
};

/* ------------------------------------------------------------------ */
/* Titles, descriptions, keywords                                      */
/* ------------------------------------------------------------------ */

/** Meta description: admin override, else the first ~155 characters of the description. */
export function productDescription(p: { seoDescription?: string; description: string | null; title: string }): string {
  if (p.seoDescription) return p.seoDescription;
  return clip(p.description || "") || `Buy ${p.title} at the best price in Pakistan from Gaba National. Official warranty, delivery nationwide.`;
}

export const productTitle = (p: { seoTitle?: string; title: string }) => p.seoTitle || (/price in pakistan/i.test(p.title) ? p.title : `${p.title} Price in Pakistan`);

export function categoryTitle(c: Category): string {
  return c.icon === "sale" ? `${c.name}: Home Appliance Deals in Pakistan` : `Gaba National ${c.name} Price in Pakistan`;
}

export function categoryDescription(c: Category, count: number): string {
  const lead = c.blurb ? `${c.blurb.replace(/[.\s]+$/, "")}. ` : "";
  const range = count > 1 ? `Compare ${count} Gaba National ${c.name} models` : `Shop Gaba National ${c.name}`;
  return clip(`${lead}${range} with prices in Pakistan. Official warranty and delivery nationwide.`, 165);
}

const unique = (list: (string | null | undefined)[]) => [...new Map(list.filter((x): x is string => Boolean(x?.trim())).map((x) => [x.toLowerCase(), x])).values()];

export function siteKeywords(brand: string, categories: Category[]): string[] {
  const names = categories.filter((c) => c.icon !== "sale").map((c) => c.name);
  return unique([brand, "GNE", "home appliances Pakistan", "home appliances Karachi", ...names.map((n) => `${n} price in Pakistan`)]);
}

export function productKeywords(p: Product, categories: Category[]): string[] {
  const names = categories.filter((c) => p.categories.includes(c.slug) && c.icon !== "sale").map((c) => c.name);
  return unique([p.title, p.model, p.model && `${p.model} price in Pakistan`, ...names.flatMap((n) => [n, `${n} price in Pakistan`]), p.vendor]);
}

/* ------------------------------------------------------------------ */
/* Metadata                                                            */
/* ------------------------------------------------------------------ */

/**
 * Title, description, canonical, OpenGraph and Twitter card for one public page.
 * Next.js replaces (doesn't merge) a parent's openGraph object, so everything is set here.
 */
export function pageMetadata({
  title,
  description,
  path,
  siteName,
  keywords,
  images,
  absoluteTitle = false,
  article,
  noindex = false,
}: {
  title: string;
  description?: string;
  /** Clean path without query string: filters and sorting all point to this URL */
  path: string;
  siteName: string;
  keywords?: string[];
  images?: { url: string; alt?: string }[];
  /** Use the title as is. Titles that already name the brand never get " | Gaba National" added. */
  absoluteTitle?: boolean;
  article?: { publishedTime: string };
  noindex?: boolean;
}): Metadata {
  const url = absolute(path);
  const pics = images?.length ? images.map((i) => ({ url: absolute(i.url), alt: i.alt || title })) : [{ url: absolute(DEFAULT_OG_IMAGE), alt: siteName, width: 1200, height: 630 }];
  const shared = { title, description, url, siteName, locale: "en_PK", images: pics };
  return {
    title: absoluteTitle || title.includes(siteName) ? { absolute: title } : title,
    description,
    keywords,
    alternates: { canonical: url },
    openGraph: article ? { type: "article", publishedTime: article.publishedTime, authors: [siteName], ...shared } : { type: "website", ...shared },
    twitter: { card: "summary_large_image", title, description, images: pics.map((i) => i.url) },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Structured data (JSON-LD). Only facts shown on the page.            */
/* ------------------------------------------------------------------ */

/** Organization + WebSite with the sitelinks search action. On every storefront page. */
export function siteJsonLd(s: SiteSettings) {
  const { contact, brand } = s;
  const phone = (p: string) => p.replace(/[^0-9+]/g, "").replace(/^0/, "+92");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: brand.name,
        alternateName: brand.shortName || undefined,
        url: `${SITE_URL}/`,
        logo: brand.logo ? absolute(brand.logo) : undefined,
        description: s.footer.about || undefined,
        email: contact.email || undefined,
        telephone: contact.phones[0] ? phone(contact.phones[0]) : undefined,
        address: contact.address
          ? { "@type": "PostalAddress", streetAddress: contact.address, addressLocality: /karachi/i.test(contact.address) ? "Karachi" : undefined, addressCountry: "PK" }
          : undefined,
        contactPoint: contact.phones.map((p) => ({ "@type": "ContactPoint", telephone: phone(p), contactType: "customer service", areaServed: "PK" })),
        sameAs: s.socials.map((x) => x.url),
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE_URL}/`,
        name: brand.name,
        inLanguage: "en-PK",
        publisher: { "@id": ORG_ID },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/shop?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function productJsonLd(p: Product, category?: string) {
  const url = absolute(`/products/${p.handle}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.title,
    sku: p.model ?? p.id,
    mpn: p.model ?? undefined,
    brand: { "@type": "Brand", name: p.vendor },
    image: p.images.map((i) => absolute(i.src)),
    description: productDescription(p),
    category,
    url,
    additionalProperty: p.specs.length ? p.specs.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value })) : undefined,
    // "Price on request" products have no offer: a price of 0 would be wrong.
    offers:
      p.price > 0
        ? {
            "@type": "Offer",
            url,
            priceCurrency: "PKR",
            price: p.price,
            itemCondition: "https://schema.org/NewCondition",
            availability: p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@id": ORG_ID },
          }
        : undefined,
  };
}

export function breadcrumbJsonLd(items: { label: string; href?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ label: "Home", href: "/" }, ...items].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.label, item: x.href ? absolute(x.href) : undefined })),
  };
}

export function collectionJsonLd(name: string, path: string, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    url: absolute(path),
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absolute(`/products/${p.handle}`), name: p.title })),
    },
  };
}

export function faqJsonLd(faqs: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  };
}

export function articleJsonLd(post: Post) {
  const url = absolute(`/blog/${post.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || undefined,
    image: [absolute(post.cover || DEFAULT_OG_IMAGE)],
    datePublished: post.publishedAt,
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "en-PK",
  };
}
