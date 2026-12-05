import type { MetadataRoute } from "next";
import { absolute, SITE_URL } from "@/lib/seo";

/** /robots.txt — crawl the shop, keep admin, API, checkout and order pages out of search results. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/checkout", "/order/", "/track"] }],
    sitemap: absolute("/sitemap.xml"),
    host: SITE_URL,
  };
}
