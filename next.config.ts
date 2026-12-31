import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy. Scripts: this site + Meta Pixel. Next.js inlines small
 * bootstrap scripts, so 'unsafe-inline' is needed without a nonce setup; only this
 * site may frame its pages (builder preview) and forms can only post back to this site.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://connect.facebook.net`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://www.facebook.com https://connect.facebook.net",
  // This site (Page Builder preview), Google Maps on /contact, Facebook for the pixel.
  "frame-src 'self' https://www.facebook.com https://maps.google.com https://www.google.com",
  // Only this site may frame its pages (the Page Builder's live preview).
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Vercel: bundle the data files and uploaded images, which the code reads from disk at runtime.
  outputFileTracingIncludes: {
    "/uploads/**": ["./data/uploads/**/*"],
    // Every server route reads the site content (settings, products, pages…) from data/*.json.
    "/**": ["./data/*.json"],
  },
  images: {
    // Uploads have unique file names, so optimized copies can be kept for a month.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    deviceSizes: [360, 480, 640, 828, 1080, 1280, 1600, 1920],
    imageSizes: [64, 96, 160, 256],
  },
  /** Links from the previous gabanational.net store keep working (and keep their Google ranking). */
  async redirects() {
    return [
      { source: "/collections/all", destination: "/shop", permanent: true },
      { source: "/collections", destination: "/shop", permanent: true },
      { source: "/products", destination: "/shop", permanent: true },
      { source: "/collections/:category/products/:handle", destination: "/products/:handle", permanent: true },
      { source: "/blogs/:blog", destination: "/blog", permanent: true },
      { source: "/blogs/:blog/:slug", destination: "/blog/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Admin and API responses must never be cached by browsers or CDNs.
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
