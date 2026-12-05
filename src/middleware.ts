import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/*
 * Runs before every /api and /admin request:
 *  1. Body size cap on API writes (413) — uploads get 8 MB, everything else 64 KB.
 *  2. Per-IP rate limit on the API (429) — a first line of defence on sale days;
 *     sensitive endpoints (login, OTP, checkout, collect) add their own stricter limits.
 *  3. /admin and /api/admin require a signed admin session (login + OTP excepted).
 * Limits are per server process (in memory). Behind Cloudflare, also enable its free
 * rate limiting / bot fight mode for network-level protection.
 */

const API_PER_MINUTE = Number(process.env.RATE_LIMIT_API_PER_MINUTE || 600);
const hits = new Map<string, { count: number; reset: number }>();

function limited(key: string, max: number): boolean {
  const now = Date.now();
  if (hits.size > 20_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}

function ip(req: NextRequest) {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      const max = pathname === "/api/admin/upload" ? 8.5 * 1024 * 1024 : 64 * 1024;
      if (Number(req.headers.get("content-length") || 0) > max) {
        return NextResponse.json({ error: "Request is too large" }, { status: 413 });
      }
    }
    const admin = pathname.startsWith("/api/admin/");
    if (limited(`${admin ? "a" : "p"}:${ip(req)}`, admin ? API_PER_MINUTE * 2 : API_PER_MINUTE)) {
      return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429, headers: { "Retry-After": "60" } });
    }
    if (!admin) return NextResponse.next();
  }

  const PUBLIC = ["/admin/login", "/admin/forgot-password", "/api/admin/login", "/api/admin/login/otp", "/api/admin/password-reset"];
  if (PUBLIC.includes(pathname)) return NextResponse.next();

  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};
