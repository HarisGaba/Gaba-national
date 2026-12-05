import "server-only";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { StoreError } from "@/lib/store";
import { GENERIC_COLLECTIONS, type GenericCollection, type Permission } from "@/types/catalog";

export async function handle(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    console.error("[api]", err);
    return NextResponse.json({ error: "Something went wrong saving your change" }, { status: 500 });
  }
}

/** Permission needed to read/write each generic collection. */
export const COLLECTION_PERMISSION: Record<GenericCollection, Permission> = {
  products: "products",
  categories: "categories",
  hero: "hero_promo",
  posts: "blogs_faqs",
  faqs: "blogs_faqs",
  subscribers: "dashboard",
  sections: "page_builder",
  testimonials: "blogs_faqs",
  pages: "page_builder",
  messages: "orders",
};

export function parseCollection(name: string): GenericCollection {
  if (!GENERIC_COLLECTIONS.includes(name as GenericCollection)) throw new StoreError(`Unknown collection "${name}"`, 404);
  return name as GenericCollection;
}

/** Make storefront pages pick up admin changes. */
export function refreshStorefront() {
  revalidatePath("/", "layout");
}

/** Best-effort client IP for rate limiting. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Tiny in-memory sliding-window rate limiter (per process). */
const buckets = new Map<string, number[]>();
let lastPrune = Date.now();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  // Keep memory bounded during traffic spikes: drop idle keys every minute.
  if (now - lastPrune > 60_000 || buckets.size > 50_000) {
    for (const [k, hits] of buckets) if (!hits.length || now - hits[hits.length - 1] > 60 * 60_000) buckets.delete(k);
    lastPrune = now;
  }
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) throw new StoreError("Too many requests. Please wait a few minutes and try again.", 429);
  hits.push(now);
  buckets.set(key, hits);
}

/** Read a JSON body with a hard size cap (protects against oversized payloads). */
export async function readJson<T = Record<string, unknown>>(req: Request, maxBytes = 64_000): Promise<T> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new StoreError("Request is too large", 413);
  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw new StoreError("Request is too large", 413);
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new StoreError("Invalid JSON body", 400);
  }
}
