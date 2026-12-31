import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, store } from "@/lib/store";
import type { Order } from "@/types/catalog";

/*
 * First-party analytics, stored as one JSON-lines file per day in data/analytics/.
 * Appending a line is cheap even during a sale; reports read the files on demand
 * (cached by file size/mtime). Raw events older than `retentionDays` are deleted.
 * No IP addresses are stored; city/region come from CDN headers or checkout.
 */

const DIR = path.join(DATA_DIR, "analytics");
const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|preview|lighthouse|headless|curl|wget|python-requests/i;

export type Channel = "direct" | "search" | "social" | "ads" | "email" | "referral";

export interface CartItemSnap {
  productId: string;
  title: string;
  model: string | null;
  quantity: number;
  price: number;
}

export interface AnalyticsEvent {
  t: number;
  type: "session" | "pageview" | "cart" | "contact" | "order";
  vid?: string;
  sid?: string;
  cartId?: string;
  path?: string;
  referrer?: string;
  channel?: Channel;
  source?: string;
  medium?: string;
  campaign?: string;
  device?: "mobile" | "desktop";
  city?: string;
  region?: string;
  country?: string;
  items?: CartItemSnap[];
  value?: number;
  contact?: { name?: string; phone?: string; email?: string; city?: string };
  orderNumber?: string;
}

/* ---------------- recording ---------------- */

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const id = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{8,64}$/i.test(v) ? v : undefined);

export function classify(referrer: string | undefined, utmSource?: string, utmMedium?: string, clickId?: boolean): Channel {
  const m = (utmMedium || "").toLowerCase();
  if (clickId || /cpc|ppc|paid|ads?$/.test(m)) return "ads";
  if (m === "email" || m === "newsletter") return "email";
  const src = `${utmSource || ""} ${referrer || ""}`.toLowerCase();
  if (/facebook|fb\.|instagram|tiktok|youtube|whatsapp|wa\.me|twitter|t\.co|x\.com|linkedin|pinterest|snapchat/.test(src)) return m === "social" || !m ? "social" : "ads";
  if (/google\.|bing\.|yahoo\.|duckduckgo|yandex|baidu/.test(src)) return "search";
  if (utmSource) return "referral";
  if (!referrer) return "direct";
  return "referral";
}

/** Geo from CDN / host headers (Cloudflare, Vercel, Netlify). No IP lookups, nothing stored if absent. */
function geo(req?: Request) {
  if (!req) return {};
  const h = (k: string) => {
    const v = req.headers.get(k);
    return v ? decodeURIComponent(v).slice(0, 60) : undefined;
  };
  return {
    city: h("cf-ipcity") || h("x-vercel-ip-city") || h("x-nf-geo-city") || undefined,
    region: h("cf-region") || h("x-vercel-ip-country-region") || undefined,
    country: h("cf-ipcountry") || h("x-vercel-ip-country") || undefined,
  };
}

let queue: Promise<unknown> = Promise.resolve();
let lastPrune = 0;

async function append(ev: AnalyticsEvent) {
  const day = new Date(ev.t).toISOString().slice(0, 10);
  const run = async () => {
    await fs.mkdir(DIR, { recursive: true });
    await fs.appendFile(path.join(DIR, `${day}.jsonl`), JSON.stringify(ev) + "\n");
  };
  queue = queue.then(run, run);
  await queue;
  if (Date.now() - lastPrune > 6 * 3600_000) {
    lastPrune = Date.now();
    prune().catch(() => undefined);
  }
}

async function prune() {
  const { analytics } = await store.getSettings();
  const cutoff = new Date(Date.now() - analytics.retentionDays * 86400_000).toISOString().slice(0, 10);
  for (const f of await fs.readdir(DIR).catch(() => [] as string[])) {
    if (/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f) && f.slice(0, 10) < cutoff) await fs.unlink(path.join(DIR, f)).catch(() => undefined);
  }
}

/** Validate and store a browser event from /api/collect. Returns false if ignored (bots, junk). */
export async function recordClientEvent(raw: Record<string, unknown>, req: Request): Promise<boolean> {
  if (BOT_RE.test(req.headers.get("user-agent") || "")) return false;
  const type = raw.type;
  const base: AnalyticsEvent = { t: Date.now(), type: "pageview", vid: id(raw.vid), sid: id(raw.sid) };
  if (!base.sid) return false;
  const ua = req.headers.get("user-agent") || "";
  const g = geo(req);

  if (type === "session") {
    const referrer = s(raw.referrer, 300);
    const refHost = referrer ? safeHost(referrer) : undefined;
    const ownHost = safeHost(req.url);
    const external = refHost && refHost !== ownHost ? refHost : undefined;
    const source = s(raw.utm_source, 80);
    const medium = s(raw.utm_medium, 80);
    await append({
      ...base,
      type: "session",
      path: s(raw.path, 300),
      referrer: external,
      source: source || external,
      medium,
      campaign: s(raw.utm_campaign, 120),
      channel: classify(external, source, medium, Boolean(raw.clickId)),
      device: /mobi|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop",
      ...g,
    });
    return true;
  }
  if (type === "pageview") {
    await append({ ...base, type: "pageview", path: s(raw.path, 300) });
    return true;
  }
  if (type === "cart") {
    const cartId = id(raw.cartId);
    if (!cartId) return false;
    const items = (Array.isArray(raw.items) ? raw.items : []).slice(0, 50).map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return {
        productId: s(o.productId, 80) || "",
        title: s(o.title, 200) || "",
        model: s(o.model, 80) || null,
        quantity: Math.min(99, Math.max(1, Math.floor(Number(o.quantity)) || 1)),
        price: Math.max(0, Number(o.price) || 0),
      };
    });
    await append({ ...base, type: "cart", cartId, items, value: items.reduce((n, i) => n + i.price * i.quantity, 0), ...g });
    return true;
  }
  if (type === "contact") {
    const cartId = id(raw.cartId);
    const c = (raw.contact ?? {}) as Record<string, unknown>;
    const contact = { name: s(c.name, 80), phone: s(c.phone, 20), email: s(c.email, 120)?.toLowerCase(), city: s(c.city, 60) };
    if (!cartId || !(contact.phone || contact.email)) return false;
    await append({ ...base, type: "contact", cartId, contact });
    return true;
  }
  return false;
}

/** Server-side events (orders). */
export async function recordServerEvent(e: { type: "order"; cartId?: string; orderNumber: string; value: number; city?: string }) {
  await append({ t: Date.now(), type: "order", cartId: e.cartId, orderNumber: e.orderNumber, value: e.value, city: e.city });
}

function safeHost(url: string): string | undefined {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/* ---------------- reading ---------------- */

const fileCache = new Map<string, { key: string; events: AnalyticsEvent[] }>();

export async function loadEvents(days: number): Promise<AnalyticsEvent[]> {
  const out: AnalyticsEvent[] = [];
  const since = Date.now() - days * 86400_000;
  for (let i = days; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
    const file = path.join(DIR, `${day}.jsonl`);
    const stat = await fs.stat(file).catch(() => null);
    if (!stat) continue;
    const key = `${stat.size}:${stat.mtimeMs}`;
    let hit = fileCache.get(file);
    if (!hit || hit.key !== key) {
      const text = await fs.readFile(file, "utf8");
      const events: AnalyticsEvent[] = [];
      for (const line of text.split("\n")) {
        if (!line) continue;
        try {
          events.push(JSON.parse(line));
        } catch {
          /* skip a torn line */
        }
      }
      hit = { key, events };
      fileCache.set(file, hit);
    }
    for (const e of hit.events) if (e.t >= since) out.push(e);
  }
  return out;
}

/* ---------------- carts ---------------- */

export type CartStatus = "active" | "abandoned" | "recovered" | "converted";

export interface CartLead {
  cartId: string;
  status: CartStatus;
  firstSeen: number;
  lastActivity: number;
  items: CartItemSnap[];
  value: number;
  contact: { name?: string; phone?: string; email?: string; city?: string };
  city?: string;
  channel?: Channel;
  source?: string;
  medium?: string;
  campaign?: string;
  orderNumber?: string;
  flagNote?: string;
}

export async function getCartLeads(days: number): Promise<CartLead[]> {
  const [events, settings, flags] = await Promise.all([loadEvents(days), store.getSettings(), store.list("cartFlags")]);
  const windowMs = settings.analytics.abandonAfterMinutes * 60_000;
  const sessions = new Map<string, AnalyticsEvent>();
  const carts = new Map<string, CartLead & { sid?: string; orderAt?: number }>();
  for (const e of events) {
    if (e.type === "session" && e.sid) sessions.set(e.sid, e);
    if (e.type === "cart" && e.cartId) {
      const prev = carts.get(e.cartId);
      carts.set(e.cartId, {
        ...(prev ?? { cartId: e.cartId, status: "active", firstSeen: e.t, contact: {} }),
        lastActivity: e.t,
        items: e.items ?? [],
        value: e.value ?? 0,
        sid: prev?.sid ?? e.sid,
        city: prev?.city ?? e.city,
      } as CartLead & { sid?: string });
    }
  }
  for (const e of events) {
    const c = e.cartId ? carts.get(e.cartId) : undefined;
    if (!c) continue;
    if (e.type === "contact" && e.contact) {
      c.contact = { ...c.contact, ...Object.fromEntries(Object.entries(e.contact).filter(([, v]) => v)) };
      c.lastActivity = Math.max(c.lastActivity, e.t);
    }
    if (e.type === "order") {
      c.orderNumber = e.orderNumber;
      c.orderAt = e.t;
    }
  }
  const flagMap = new Map(flags.map((f) => [f.id, f]));
  const now = Date.now();
  const leads: CartLead[] = [];
  for (const c of carts.values()) {
    if (!c.items.length && !c.orderNumber) continue; // emptied carts aren't leads
    const sess = c.sid ? sessions.get(c.sid) : undefined;
    let status: CartStatus;
    if (c.orderNumber) status = c.orderAt && c.orderAt - c.lastActivity > windowMs ? "recovered" : "converted";
    else status = now - c.lastActivity > windowMs ? "abandoned" : "active";
    const flag = flagMap.get(c.cartId);
    if (flag && status !== "converted") status = flag.status;
    leads.push({
      cartId: c.cartId,
      status,
      firstSeen: c.firstSeen,
      lastActivity: c.lastActivity,
      items: c.items,
      value: c.value,
      contact: c.contact,
      city: c.contact.city || c.city || sess?.city,
      channel: sess?.channel,
      source: sess?.source,
      medium: sess?.medium,
      campaign: sess?.campaign,
      orderNumber: c.orderNumber,
      flagNote: flag?.note,
    });
  }
  return leads.sort((a, b) => b.lastActivity - a.lastActivity);
}

/* ---------------- dashboard summary ---------------- */

export interface DayPoint {
  day: string;
  sessions: number;
  orders: number;
  revenue: number;
}

/** Headline figures for one period; the dashboard shows this period next to the one before it. */
export interface PeriodTotals {
  sessions: number;
  visitors: number;
  pageviews: number;
  cartSessions: number;
  checkoutSessions: number;
  orders: number;
  fulfilled: number;
  revenue: number;
  aov: number;
  conversionRate: number;
  addToCartRate: number;
  /** Share of this period's customers who had ordered before (or ordered more than once) */
  returningRate: number;
  /** gross - discounts - refunds = net; net + shipping = revenue */
  gross: number;
  discounts: number;
  refunds: number;
  net: number;
  shipping: number;
}

export interface Summary extends PeriodTotals {
  days: number;
  /** First and last day (YYYY-MM-DD, Pakistan time) of this period and the one before it */
  range: { from: string; to: string; prevFrom: string; prevTo: string };
  prev: PeriodTotals;
  abandonedCarts: number;
  abandonedValue: number;
  byChannel: { key: string; count: number }[];
  bySource: { key: string; count: number }[];
  byCampaign: { key: string; count: number }[];
  byCity: { key: string; sessions: number; orders: number; revenue: number }[];
  byLanding: { key: string; count: number }[];
  byDevice: { key: string; count: number }[];
  /** Revenue by the visit channel each order came from ("untracked" when it can't be linked to a visit) */
  salesByChannel: { key: string; value: number }[];
  topProducts: { key: string; value: number; prev: number }[];
  daily: DayPoint[];
  prevDaily: DayPoint[];
}

const top = (m: Map<string, number>, n = 8) =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, count]) => ({ key, count }));
const bump = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);

const DAY = 86400_000;
/** Days are Pakistan calendar days (UTC+5, no daylight saving), wherever the server runs. */
const PKT = 5 * 3600_000;
const dayKey = (t: number) => new Date(t + PKT).toISOString().slice(0, 10);
const startOfDay = (t: number) => Math.floor((t + PKT) / DAY) * DAY - PKT;
const customerKey = (o: Order) => o.customer.phone.replace(/[^0-9]/g, "").slice(-10) || o.customer.email || o.id;

function totals(events: AnalyticsEvent[], placed: Order[], firstOrderAt: Map<string, number>): PeriodTotals {
  const sessions = events.filter((e) => e.type === "session");
  const sids = (type: AnalyticsEvent["type"]) => new Set(events.filter((e) => e.type === type && (type !== "cart" || e.items?.length)).map((e) => e.sid)).size;
  const refunded = placed.filter((o) => o.status === "refunded");
  const counted = placed.filter((o) => o.status !== "refunded");
  const sum = (list: Order[], f: (o: Order) => number) => list.reduce((n, o) => n + f(o), 0);

  const gross = sum(placed, (o) => o.subtotal);
  const discounts = sum(placed, (o) => o.discount);
  const refunds = sum(refunded, (o) => o.subtotal - o.discount);
  const shipping = sum(counted, (o) => o.shipping);
  const revenue = sum(counted, (o) => o.total);

  const perCustomer = new Map<string, { n: number; first: number }>();
  for (const o of counted) {
    const k = customerKey(o);
    const t = Date.parse(o.createdAt);
    const c = perCustomer.get(k);
    perCustomer.set(k, { n: (c?.n ?? 0) + 1, first: Math.min(c?.first ?? t, t) });
  }
  const returning = [...perCustomer].filter(([k, c]) => c.n > 1 || (firstOrderAt.get(k) ?? c.first) < c.first).length;
  const cartSessions = sids("cart");
  return {
    sessions: sessions.length,
    visitors: new Set(sessions.map((e) => e.vid).filter(Boolean)).size,
    pageviews: events.filter((e) => e.type === "pageview").length,
    cartSessions,
    checkoutSessions: sids("contact"),
    orders: counted.length,
    fulfilled: counted.filter((o) => o.status === "dispatched" || o.status === "delivered").length,
    revenue,
    aov: counted.length ? revenue / counted.length : 0,
    conversionRate: sessions.length ? counted.length / sessions.length : 0,
    addToCartRate: sessions.length ? cartSessions / sessions.length : 0,
    returningRate: perCustomer.size ? returning / perCustomer.size : 0,
    gross,
    discounts,
    refunds,
    net: gross - discounts - refunds,
    shipping,
  };
}

function dailySeries(from: number, days: number, events: AnalyticsEvent[], counted: Order[]): DayPoint[] {
  const map = new Map<string, DayPoint>();
  for (let i = 0; i < days; i++) {
    const day = dayKey(from + i * DAY);
    map.set(day, { day, sessions: 0, orders: 0, revenue: 0 });
  }
  for (const e of events) {
    const d = e.type === "session" ? map.get(dayKey(e.t)) : undefined;
    if (d) d.sessions++;
  }
  for (const o of counted) {
    const d = map.get(dayKey(Date.parse(o.createdAt)));
    if (d) {
      d.orders++;
      d.revenue += o.total;
    }
  }
  return [...map.values()];
}

function productSales(counted: Order[]): Map<string, { key: string; value: number }> {
  const m = new Map<string, { key: string; value: number }>();
  for (const o of counted) {
    for (const i of o.items) {
      const row = m.get(i.productId) ?? { key: i.model || i.title, value: 0 };
      row.value += i.lineTotal;
      m.set(i.productId, row);
    }
  }
  return m;
}

export async function getSummary(days: number): Promise<Summary> {
  const from = startOfDay(Date.now()) - (days - 1) * DAY;
  const prevFrom = from - days * DAY;
  const [allEvents, allOrders, leads] = await Promise.all([loadEvents(days * 2 + 1), store.list("orders"), getCartLeads(days)]);

  const events = allEvents.filter((e) => e.t >= from);
  const prevEvents = allEvents.filter((e) => e.t >= prevFrom && e.t < from);
  const at = (o: Order) => Date.parse(o.createdAt);
  const placedAll = allOrders.filter((o) => o.status !== "cancelled");
  const placed = placedAll.filter((o) => at(o) >= from);
  const prevPlaced = placedAll.filter((o) => at(o) >= prevFrom && at(o) < from);
  const orders = placed.filter((o) => o.status !== "refunded");
  const prevOrders = prevPlaced.filter((o) => o.status !== "refunded");
  const firstOrderAt = new Map<string, number>();
  for (const o of placedAll) {
    if (o.status === "refunded") continue;
    const k = customerKey(o);
    firstOrderAt.set(k, Math.min(firstOrderAt.get(k) ?? Infinity, at(o)));
  }

  const channel = new Map<string, number>();
  const source = new Map<string, number>();
  const campaign = new Map<string, number>();
  const landing = new Map<string, number>();
  const device = new Map<string, number>();
  const city = new Map<string, { sessions: number; orders: number; revenue: number }>();
  const cityRow = (k: string) => {
    const key = k.trim() ? k.trim().replace(/\b\w/g, (c) => c.toUpperCase()) : "Unknown";
    if (!city.has(key)) city.set(key, { sessions: 0, orders: 0, revenue: 0 });
    return city.get(key)!;
  };
  for (const e of events) {
    if (e.type !== "session") continue;
    bump(channel, e.channel ?? "direct");
    if (e.source) bump(source, `${e.source}${e.medium ? ` / ${e.medium}` : ""}`);
    if (e.campaign) bump(campaign, e.campaign);
    bump(landing, (e.path || "/").split("?")[0]);
    bump(device, e.device ?? "desktop");
    cityRow(e.city ?? "").sessions++;
  }

  const orderChannel = new Map(leads.filter((l) => l.orderNumber && l.channel).map((l) => [l.orderNumber!, l.channel!]));
  const salesChannel = new Map<string, number>();
  for (const o of orders) {
    const r = cityRow(o.customer.city);
    r.orders++;
    r.revenue += o.total;
    bump(salesChannel, orderChannel.get(o.number) ?? "untracked", o.total);
  }

  const prevProducts = productSales(prevOrders);
  const abandoned = leads.filter((l) => l.status === "abandoned");
  return {
    days,
    range: { from: dayKey(from), to: dayKey(Date.now()), prevFrom: dayKey(prevFrom), prevTo: dayKey(from - DAY) },
    ...totals(events, placed, firstOrderAt),
    prev: totals(prevEvents, prevPlaced, firstOrderAt),
    abandonedCarts: abandoned.length,
    abandonedValue: abandoned.reduce((n, l) => n + l.value, 0),
    byChannel: top(channel),
    bySource: top(source),
    byCampaign: top(campaign),
    byCity: [...city.entries()]
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => b.orders - a.orders || b.sessions - a.sessions)
      .slice(0, 10),
    byLanding: top(landing),
    byDevice: top(device, 3),
    salesByChannel: [...salesChannel].map(([key, value]) => ({ key, value })),
    topProducts: [...productSales(orders)]
      .sort((a, b) => b[1].value - a[1].value)
      .slice(0, 5)
      .map(([id, row]) => ({ ...row, prev: prevProducts.get(id)?.value ?? 0 })),
    daily: dailySeries(from, days, events, orders),
    prevDaily: dailySeries(prevFrom, days, prevEvents, prevOrders),
  };
}

/* ---------------- customers ---------------- */

export interface CustomerRecord {
  key: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  orders: number;
  totalSpent: number;
  firstOrder: string;
  lastOrder: string;
  lastOrderNumber: string;
}

/** Customers aggregated from orders, keyed by phone (last 10 digits). */
export async function getCustomers(): Promise<CustomerRecord[]> {
  const orders = (await store.list("orders")).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const map = new Map<string, CustomerRecord>();
  for (const o of orders) {
    const key = o.customer.phone.replace(/[^0-9]/g, "").slice(-10) || o.customer.email || o.id;
    const counted = o.status !== "cancelled" && o.status !== "refunded";
    const prev = map.get(key);
    map.set(key, {
      key,
      name: o.customer.name,
      phone: o.customer.phone,
      email: o.customer.email || prev?.email || "",
      city: o.customer.city,
      orders: (prev?.orders ?? 0) + 1,
      totalSpent: (prev?.totalSpent ?? 0) + (counted ? o.total : 0),
      firstOrder: prev?.firstOrder ?? o.createdAt,
      lastOrder: o.createdAt,
      lastOrderNumber: o.number,
    });
  }
  return [...map.values()].sort((a, b) => b.lastOrder.localeCompare(a.lastOrder));
}

/* ---------------- CSV ---------------- */

export function csv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    const t = v === null || v === undefined ? "" : String(v);
    // Neutralise spreadsheet formulas (CSV injection) and quote when needed.
    const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Pakistani number → E.164 digits without "+", as Meta's customer-list format expects. */
export function e164pk(phone?: string): string {
  const d = (phone || "").replace(/[^0-9]/g, "");
  if (!d) return "";
  if (d.startsWith("92") && d.length === 12) return d;
  if (d.startsWith("0") && d.length === 11) return `92${d.slice(1)}`;
  if (d.length === 10 && d.startsWith("3")) return `92${d}`;
  return d;
}
