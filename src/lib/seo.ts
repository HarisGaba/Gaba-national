/** Absolute site origin for canonical URLs, sitemap and OpenGraph. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const absolute = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE_URL}${src.startsWith("/") ? "" : "/"}${src}`);

/** Meta description: admin override, else the first ~155 characters of the description. */
export function productDescription(p: { seoDescription?: string; description: string | null; title: string }): string {
  if (p.seoDescription) return p.seoDescription;
  const d = (p.description || "").replace(/\s+/g, " ").trim();
  if (!d) return `Buy ${p.title} at the best price in Pakistan from Sind Radio House, Regal Market Saddar, Karachi. Genuine product with official warranty.`;
  return d.length > 155 ? `${d.slice(0, 152).replace(/\s+\S*$/, "")}…` : d;
}

export const productTitle = (p: { seoTitle?: string; title: string }) => p.seoTitle || `${p.title} Price in Pakistan`;
