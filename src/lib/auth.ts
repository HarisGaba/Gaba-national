/**
 * Session tokens for /admin. Edge-safe (Web Crypto only) so middleware can
 * verify signatures; user lookups and permission checks live in
 * src/lib/admin-session.ts (server only).
 *
 *   ADMIN_SESSION_SECRET  random string, 32+ chars; signs session cookies
 *   ADMIN_USERNAME / ADMIN_PASSWORD  only used to create the first super admin
 */

export const SESSION_COOKIE = "gn_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
/** Cookie holding the half-finished login (password OK, waiting for the OTP) */
export const OTP_COOKIE = "gn_admin_otp";
export const OTP_TTL_SECONDS = 60 * 10;

const enc = new TextEncoder();

function secret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET || "";
  if (s.length >= 16) return s;
  // Development fallback: derive from the bootstrap password.
  const p = process.env.ADMIN_PASSWORD || "";
  return p ? `derived:${p}:gaba-national` : null;
}

export function hasSessionSecret(): boolean {
  return secret() !== null;
}

function b64url(bytes: Uint8Array | string): string {
  const str = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): string {
  return atob(s.replace(/-/g, "+").replace(/_/g, "/"));
}

async function hmac(data: string, key: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data))));
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface SessionClaims {
  uid: string;
  /** User's sessionVersion when the token was issued */
  v: number;
}

/** "s" = full admin session, "otp" = password checked, waiting for the second factor */
/** "reset" = forgot-password flow: email verified step pending */
type Purpose = "s" | "otp" | "reset";

export async function createSessionToken(claims: SessionClaims, purpose: Purpose = "s"): Promise<string> {
  const key = secret();
  if (!key) throw new Error("ADMIN_SESSION_SECRET is not set");
  const ttl = purpose === "s" ? SESSION_TTL_SECONDS : OTP_TTL_SECONDS;
  const payload = b64url(JSON.stringify({ ...claims, p: purpose, exp: Math.floor(Date.now() / 1000) + ttl }));
  return `${payload}.${await hmac(payload, key)}`;
}

export async function verifySessionToken(token: string | undefined | null, purpose: Purpose = "s"): Promise<SessionClaims | null> {
  const key = secret();
  if (!token || !key) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, await hmac(payload, key))) return null;
  try {
    const data = JSON.parse(fromB64url(payload)) as SessionClaims & { exp: number; p?: string };
    if (!data.uid || !data.exp || data.exp < Date.now() / 1000 || data.p !== purpose) return null;
    return { uid: data.uid, v: Number(data.v) || 0 };
  } catch {
    return null;
  }
}

/** Cookie options shared by session and OTP cookies. */
export function cookieOptions(req: Request, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    // Secure whenever served over HTTPS (directly or behind a proxy), and always in production.
    secure: process.env.NODE_ENV === "production" && process.env.ADMIN_ALLOW_HTTP !== "true" ? true : new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge,
  };
}
