"use client";

/*
 * Browser-side tracking helpers: first-party analytics beacons (/api/collect)
 * and Meta Pixel events. Everything fails silently: tracking must never break shopping.
 */

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[] };
    _fbq?: unknown;
  }
}

const rid = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).replace(/[^a-z0-9-]/gi, "");

function stored(storage: Storage | undefined, key: string, create: () => string): string {
  try {
    if (!storage) return create();
    let v = storage.getItem(key);
    if (!v) {
      v = create();
      storage.setItem(key, v);
    }
    return v;
  } catch {
    return create();
  }
}

export const visitorId = () => stored(typeof localStorage !== "undefined" ? localStorage : undefined, "gn_vid", rid);
export const sessionId = () => stored(typeof sessionStorage !== "undefined" ? sessionStorage : undefined, "gn_sid", rid);

/** Cart id for abandoned-cart tracking; a new one after each order. */
export const cartId = () => stored(typeof localStorage !== "undefined" ? localStorage : undefined, "gn_cart_id", rid);
export function resetCartId() {
  try {
    localStorage.removeItem("gn_cart_id");
  } catch {
    /* ignore */
  }
}

/** True inside the admin Page Builder's preview iframe: never count those views. */
function framed() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function collect(event: Record<string, unknown>) {
  try {
    if (framed()) return;
    const body = JSON.stringify({ ...event, vid: visitorId(), sid: sessionId() });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/collect", new Blob([body], { type: "application/json" }));
    else fetch("/api/collect", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}

/** Record the session once per browser tab session, with referrer + UTM attribution. */
export function startSession() {
  try {
    if (sessionStorage.getItem("gn_session_sent")) return;
    sessionStorage.setItem("gn_session_sent", "1");
    const q = new URLSearchParams(location.search);
    collect({
      type: "session",
      path: location.pathname + location.search,
      referrer: document.referrer,
      utm_source: q.get("utm_source") || undefined,
      utm_medium: q.get("utm_medium") || undefined,
      utm_campaign: q.get("utm_campaign") || undefined,
      clickId: Boolean(q.get("fbclid") || q.get("gclid") || q.get("ttclid")),
    });
  } catch {
    /* ignore */
  }
}

/* ---------------- Meta Pixel ---------------- */

export type PixelContent = { id: string; quantity: number; item_price?: number };

export function pixel(event: "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase", data?: Record<string, unknown>, eventID?: string) {
  if (typeof window !== "undefined" && framed()) return;
  try {
    if (!window.fbq) return;
    if (data) window.fbq("track", event, data, eventID ? { eventID } : undefined);
    else window.fbq("track", event);
  } catch {
    /* ignore */
  }
}

/** Content id used for the pixel catalogue: model code when there is one. */
export const contentId = (p: { model: string | null; productId?: string; id?: string }) => p.model || p.productId || p.id || "";
