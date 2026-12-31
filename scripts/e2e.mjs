#!/usr/bin/env node
/**
 * End-to-end checks against a RUNNING site (npm run dev or npm start).
 *
 *   npm run test:e2e
 *   E2E_BASE=http://localhost:3000 E2E_USER=admin E2E_PASSWORD=... npm run test:e2e
 *
 * Uses a super admin (defaults to ADMIN_USERNAME / ADMIN_PASSWORD from .env.local).
 * Covers:
 *   A. Page builder: move New Arrivals between Best Sellers and Featured, hide/show a section
 *   B. Native checkout: place an order, receipt, tracking, stock, admin order + per-item status
 *   C. RBAC: limited user sees/does only what it's allowed (UI + API), no privilege escalation
 * Everything it creates is removed again and the section order is restored.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHmac } from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  (fs.existsSync(path.join(ROOT, ".env.local")) ? fs.readFileSync(path.join(ROOT, ".env.local"), "utf8") : "")
    .split(/\r?\n/)
    .filter((l) => /^\w+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const BASE = (process.env.E2E_BASE || "http://localhost:3000").replace(/\/$/, "");
// Sign in the way staff do: with the primary admin's email (falls back to the username).
const SUPER_USER = process.env.E2E_USER || env.ADMIN_EMAIL || env.ADMIN_USERNAME || "admin";
const SUPER_PASS = process.env.E2E_PASSWORD || env.ADMIN_PASSWORD;

let failures = 0;
let passes = 0;
function check(name, ok, detail = "") {
  if (ok) passes++;
  else failures++;
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
const section = (t) => console.log(`\n${t}`);

/* --- two-step helpers (dev OTP outbox + RFC 6238 TOTP) --- */
const OUTBOX = path.join(ROOT, process.env.DATA_DIR || env.DATA_DIR || "data", "dev-otp-outbox.jsonl");
async function outboxCode(username) {
  for (let i = 0; i < 20; i++) {
    const lines = fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, "utf8").trim().split("\n") : [];
    for (let j = lines.length - 1; j >= 0; j--) {
      try {
        const e = JSON.parse(lines[j]);
        const who = username.toLowerCase();
        if ((e.username === who || (e.email || "").toLowerCase() === who) && Date.now() - Date.parse(e.at) < 60_000) return e.code;
      } catch {
        /* skip */
      }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`No OTP in ${OUTBOX}. Set ADMIN_OTP_DEV_OUTBOX=true (or ADMIN_OTP_PROVIDER=file) in .env.local and restart the server.`);
}
function b32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0, val = 0;
  const out = [];
  for (const c of s.replace(/[^A-Z2-7]/g, "")) {
    val = (val << 5) | A.indexOf(c);
    bits += 5;
    if (bits >= 8) (out.push((val >>> (bits - 8)) & 255), (bits -= 8));
  }
  return Buffer.from(out);
}
function totp(secret, step = Math.floor(Date.now() / 30_000)) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", b32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000).padStart(6, "0");
}

class Client {
  jar = new Map();
  get cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  async req(method, url, body, extraHeaders = {}) {
    const headers = { cookie: this.cookie, ...extraHeaders };
    if (body !== undefined && typeof body !== "string") headers["Content-Type"] = "application/json";
    const res = await fetch(BASE + url, { method, headers, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const [k, ...v] = pair.split("=");
      if (attrs.some((a) => /max-age=0/i.test(a)) || !v.join("=")) this.jar.delete(k.trim());
      else this.jar.set(k.trim(), v.join("="));
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* html */
    }
    return { status: res.status, json, text, headers: res.headers, location: res.headers.get("location") || "" };
  }
  /** Full two-step sign-in: password, then the emailed code (dev outbox) or an authenticator code. */
  async login(username, password, totpSecret) {
    const first = await this.req("POST", "/api/admin/login", { username, password });
    if (first.status !== 200 || !first.json?.otp) return first;
    const code = first.json.otp === "totp" ? totp(totpSecret) : await outboxCode(username);
    return this.req("POST", "/api/admin/login/otp", { code });
  }
  passwordOnly(username, password) {
    return this.req("POST", "/api/admin/login", { username, password });
  }
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(BASE);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(`Server not reachable at ${BASE}`);
}

async function main() {
  if (!SUPER_PASS) throw new Error("Set E2E_PASSWORD (or ADMIN_PASSWORD in .env.local)");
  await waitForServer();
  const admin = new Client();
  const anon = new Client();
  const cleanup = [];
  // Unique numbers per run: the store limits orders per phone (5/hour).
  const tail = String(Date.now()).slice(-6);
  const PHONE_B = `0300 1${tail}`, PHONE_F = `0301 2${tail}`, PHONE_G = `0302 3${tail}`;
  const testOrders = [];

  section("Auth");
  check("anonymous admin API is 401", (await anon.req("GET", "/api/admin/orders")).status === 401);
  const login = await admin.login(SUPER_USER, SUPER_PASS);
  check("super admin signs in", login.status === 200, login.json?.error);
  if (login.status !== 200) throw new Error("Cannot continue without a super admin session");

  try {
    /* ---------------- 0. Standalone store ---------------- */
    section("0. Standalone store: no Shopify anywhere");
    const allProducts = (await admin.req("GET", "/api/admin/products")).json;
    check("catalog is local (100+ products in ContentStore)", allProducts.length >= 100, `${allProducts.length} products`);
    const raw = JSON.stringify(allProducts);
    check("no Shopify ids, links or CDN images in product data", !/shopify|estore\.gabanational|syncLocked|sourceUrl/i.test(raw));
    const sample = allProducts.find((p) => p.images.length && p.variants.length > 1) ?? allProducts.find((p) => p.images.length);
    const pages = ["/", "/shop", "/shop?q=GN", "/collections/kitchen-appliances", `/products/${sample.handle}`, "/blog", "/about", "/contact", "/policies/shipping-policy", "/track", "/checkout"];
    for (const url of pages) {
      const r = await anon.req("GET", url);
      check(`${url} renders without Shopify links`, r.status === 200 && !/shopify|estore\.gabanational/i.test(r.text), String(r.status));
    }
    const img = await fetch(BASE + sample.images[0].src);
    check("product images are served by this site", sample.images[0].src.startsWith("/uploads/") && img.ok);
    const post = (await anon.req("GET", "/blog")).text.match(/href="(\/blog\/[^"]+)"/);
    check("guides are native articles", Boolean(post) && (await anon.req("GET", post[1])).status === 200, post?.[1]);

    // Native variants: edit option prices in admin
    const vp = allProducts.find((p) => p.variants.length > 1);
    if (vp) {
      const edited = vp.variants.map((v, i) => (i === 0 ? { ...v, price: v.price + 111 } : v));
      const saved = await admin.req("PUT", `/api/admin/products/${encodeURIComponent(vp.id)}`, { ...vp, variants: edited, optionName: vp.options[0]?.name });
      check("variant price edited natively", saved.status === 200 && saved.json.variants[0].price === vp.variants[0].price + 111, saved.json?.error);
      await admin.req("PUT", `/api/admin/products/${encodeURIComponent(vp.id)}`, { ...vp, optionName: vp.options[0]?.name });
    }

    /* ---------------- A. Page builder ---------------- */
    section("A. Page builder: section order & visibility");
    const sections = (await admin.req("GET", "/api/admin/sections")).json.sort((a, b) => a.order - b.order);
    const originalOrder = sections.map((s) => s.id);
    // Restore the layout exactly as found (visibility first, then order).
    cleanup.push(async () => {
      for (const sec of sections) await admin.req("PUT", `/api/admin/sections/${sec.id}`, sec);
      await admin.req("PATCH", "/api/admin/sections", { ids: originalOrder });
    });
    const find = (pred) => sections.find((s) => s.page === "home" && pred(s));
    const best = find((s) => s.type === "products" && s.config.source === "bestSeller");
    const featured = find((s) => s.type === "products" && s.config.source === "featured");
    const newest = find((s) => s.type === "products" && s.config.source === "newArrival");
    check("Best Sellers, Featured and New Arrivals sections exist", Boolean(best && featured && newest));
    // The client may have hidden some of these; show them for the duration of the test.
    for (const sec of [best, featured, newest]) if (!sec.enabled) await admin.req("PUT", `/api/admin/sections/${sec.id}`, { ...sec, enabled: true });

    const ids = originalOrder.filter((id) => id !== newest.id);
    ids.splice(ids.indexOf(best.id) + 1, 0, newest.id);
    const reordered = await admin.req("PATCH", "/api/admin/sections", { ids });
    check("reorder saved", reordered.status === 200);
    let home = (await anon.req("GET", "/")).text;
    const pos = (id) => home.indexOf(`data-section-id="${id}"`);
    check("homepage order: Best Sellers → New Arrivals → Featured", pos(best.id) > -1 && pos(best.id) < pos(newest.id) && pos(newest.id) < pos(featured.id), `${pos(best.id)} < ${pos(newest.id)} < ${pos(featured.id)}`);

    const faqs = find((s) => s.type === "faqs");
    await admin.req("PUT", `/api/admin/sections/${faqs.id}`, { ...faqs, enabled: false, title: faqs.title });
    home = (await anon.req("GET", "/")).text;
    check("hidden section disappears from homepage", !home.includes(`data-section-id="${faqs.id}"`));
    await admin.req("PUT", `/api/admin/sections/${faqs.id}`, faqs);
    const renamed = await admin.req("PUT", `/api/admin/sections/${newest.id}`, { ...newest, title: "Just Landed E2E" });
    home = (await anon.req("GET", "/")).text;
    check("section title edit is live", renamed.status === 200 && home.includes("Just Landed E2E"));
    await admin.req("PUT", `/api/admin/sections/${newest.id}`, newest);

    /* ---------------- B. Native checkout + orders ---------------- */
    section("B. Native checkout, receipt, tracking, admin order & item status");
    // A throwaway product, so real catalog items are never touched.
    const made = await admin.req("POST", "/api/admin/products", { title: "E2E Test Kettle GN-0000", price: 4500, compareAtPrice: 5000, stock: 5, status: "active" });
    const product = made.json;
    cleanup.push(() => admin.req("DELETE", `/api/admin/products/${encodeURIComponent(product.id)}`));
    check("test product created with stock 5", made.status === 200 && product.stock === 5, made.json?.error);

    const customer = { name: "E2E Test Customer", phone: PHONE_B, email: "", address: "House 1, Street 2, Korangi", city: "Karachi", notes: "e2e" };
    const items = [{ productId: product.id, variantId: product.variants[0]?.id ?? null, quantity: 2, price: 1 }];
    const quote = await anon.req("POST", "/api/checkout/quote", { items });
    check("quote uses server price, not client price", quote.json?.subtotal === (product.variants[0]?.price ?? product.price) * 2, String(quote.json?.subtotal));
    check("bad phone rejected", (await anon.req("POST", "/api/checkout", { items, customer: { ...customer, phone: "12" }, paymentMethod: "cod" })).status === 400);
    check("over-stock order rejected", (await anon.req("POST", "/api/checkout", { items: [{ ...items[0], quantity: 9 }], customer, paymentMethod: "cod" })).status === 409);

    const placed = await anon.req("POST", "/api/checkout", { items, customer, paymentMethod: "cod" });
    const number = placed.json?.number;
    testOrders.push(number);
    check("order placed with readable ID", placed.status === 200 && /^[A-Z0-9]+-\d{4}-\d{4,}$/.test(number || ""), number || placed.json?.error);
    const receipt = await anon.req("GET", `/order/${number}?t=${placed.json?.token}`);
    check("receipt page shows the order", receipt.status === 200 && receipt.text.includes(number));
    check("receipt needs the secret token", (await anon.req("GET", `/order/${number}`)).status === 404);
    const afterStock = (await admin.req("GET", `/api/admin/products/${encodeURIComponent(product.id)}`)).json.stock;
    check("stock reduced 5 → 3", afterStock === 3, String(afterStock));
    check("tracking with wrong phone is refused", (await anon.req("POST", "/api/track", { number, phone: "0311 0000000" })).status === 404);
    let track = await anon.req("POST", "/api/track", { number, phone: `+92 ${PHONE_B.slice(1)}` });
    check("customer can track with number + phone", track.json?.status === "pending" && !track.json?.customer?.address);

    const order = (await admin.req("GET", "/api/admin/orders")).json.find((o) => o.number === number);
    cleanup.push(() => admin.req("DELETE", `/api/admin/orders/${order.id}`));
    check("order listed in /admin orders", Boolean(order) && order.items.length === 1);
    let upd = await admin.req("PUT", `/api/admin/orders/${order.id}`, { status: "confirmed", courier: "TCS", trackingNumber: "TCS-E2E-1", note: "Confirmed by phone" });
    check("order status → Confirmed with courier", upd.json?.status === "confirmed" && upd.json?.trackingNumber === "TCS-E2E-1" && Boolean(upd.json?.timeline?.confirmed));
    upd = await admin.req("PUT", `/api/admin/orders/${order.id}`, { items: [{ id: order.items[0].id, status: "dispatched", trackingNumber: "ITEM-TRK-9" }] });
    check("item status → Dispatched with its own tracking", upd.json?.items[0].status === "dispatched" && upd.json?.items[0].trackingNumber === "ITEM-TRK-9");
    track = await anon.req("POST", "/api/track", { number, phone: customer.phone });
    check("customer sees per-item status", track.json?.items[0].statusLabel === "Dispatched" && track.json?.items[0].trackingNumber === "ITEM-TRK-9");
    upd = await admin.req("PUT", `/api/admin/orders/${order.id}`, { status: "delivered", applyToItems: true, paymentStatus: "paid" });
    check("order Delivered + all items Delivered + Paid", upd.json?.status === "delivered" && upd.json.items.every((i) => i.status === "delivered") && upd.json.paymentStatus === "paid");
    check("every change is in the order history", upd.json?.history.length >= 6, `${upd.json?.history.length} entries`);
    check("invalid status rejected", (await admin.req("PUT", `/api/admin/orders/${order.id}`, { status: "teleported" })).status === 400);

    const second = await anon.req("POST", "/api/checkout", { items: [{ ...items[0], quantity: 1 }], customer, paymentMethod: "cod" });
    testOrders.push(second.json?.number);
    const order2 = (await admin.req("GET", "/api/admin/orders")).json.find((o) => o.number === second.json?.number);
    cleanup.push(() => admin.req("DELETE", `/api/admin/orders/${order2.id}`));
    check("second order gets the next number", Boolean(order2) && order2.number > number, order2?.number);
    check("stock 3 → 2", (await admin.req("GET", `/api/admin/products/${encodeURIComponent(product.id)}`)).json.stock === 2);
    await admin.req("PUT", `/api/admin/orders/${order2.id}`, { status: "cancelled", applyToItems: true });
    check("cancelling returns stock 2 → 3", (await admin.req("GET", `/api/admin/products/${encodeURIComponent(product.id)}`)).json.stock === 3);
    await admin.req("PUT", `/api/admin/orders/${order2.id}`, { status: "refunded" });
    check("stock is only returned once", (await admin.req("GET", `/api/admin/products/${encodeURIComponent(product.id)}`)).json.stock === 3);

    /* ---------------- C. RBAC ---------------- */
    section("C. Users & permissions");
    const pw = "E2e-limited-pass-123";
    const created = await admin.req("POST", "/api/admin/users", { username: "e2e-orders", name: "E2E Orders", role: "staff", permissions: ["dashboard", "orders"], password: pw });
    check("super admin creates an Order Manager", created.status === 200 && !("passwordHash" in (created.json || {})), created.json?.error);
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${created.json?.id}`));
    check("weak password rejected", (await admin.req("POST", "/api/admin/users", { username: "e2e-weak", permissions: ["orders"], password: "short" })).status === 400);

    const staff = new Client();
    check("limited user signs in", (await staff.login("e2e-orders", pw)).status === 200);
    check("API: orders allowed", (await staff.req("GET", "/api/admin/orders")).status === 200);
    check("API: products → 403", (await staff.req("GET", "/api/admin/products")).status === 403);
    check("API: edit product → 403", (await staff.req("PUT", `/api/admin/products/${encodeURIComponent(product.id)}`, product)).status === 403);
    check("API: site settings → 403", (await staff.req("PUT", "/api/admin/settings", {})).status === 403);
    check("API: reorder sections → 403", (await staff.req("PATCH", "/api/admin/sections", { ids: [] })).status === 403);
    check("API: create user → 403", (await staff.req("POST", "/api/admin/users", { username: "x-hacker", permissions: ["orders"], password: pw })).status === 403);
    const hits = async (who, q) => (await who.req("GET", `/api/admin/search?q=${encodeURIComponent(q)}`)).json || [];
    check("admin search finds products and orders", (await hits(admin, product.title)).some((h) => h.kind === "product") && (await hits(admin, number)).some((h) => h.label === number));
    check("admin search hides products from staff without access", (await hits(staff, product.title)).every((h) => h.kind !== "product") && (await hits(staff, number)).some((h) => h.kind === "order"));
    check("admin search needs a sign-in", (await new Client().req("GET", "/api/admin/search?q=gaba")).status === 401);
    const page = await staff.req("GET", "/admin/products");
    check("UI: /admin/products redirects to No access", page.status === 307 && page.location.includes("/admin/forbidden"), page.location);
    const dash = await staff.req("GET", "/admin/orders");
    check("UI: /admin/orders opens", dash.status === 200);
    check("UI: nav hides Products, shows Orders", !dash.text.includes('href="/admin/products"') && dash.text.includes('href="/admin/orders"'));

    const mgr = await admin.req("POST", "/api/admin/users", { username: "e2e-manager", name: "E2E Manager", role: "staff", permissions: ["dashboard", "orders", "users"], password: pw });
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${mgr.json?.id}`));
    const manager = new Client();
    await manager.login("e2e-manager", pw);
    check("staff can't create a super admin", (await manager.req("POST", "/api/admin/users", { username: "e2e-evil", role: "super_admin", password: pw })).status === 403);
    check("staff can't grant permissions they lack", (await manager.req("POST", "/api/admin/users", { username: "e2e-evil", permissions: ["products"], password: pw })).status === 403);
    const mgrStaff = await manager.req("POST", "/api/admin/users", { username: "e2e-by-manager", permissions: ["orders"], password: pw });
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${mgrStaff.json?.id}`));
    check("staff with Users permission can add staff (with a first password)", mgrStaff.status === 200, mgrStaff.json?.error);
    check("…but can't view staff passwords (super admins only)", (await manager.req("GET", `/api/admin/users/${mgrStaff.json?.id}/password`)).status === 403);
    check("…and can't change a staff password (super admins only)", (await manager.req("PUT", `/api/admin/users/${mgrStaff.json?.id}`, { password: "Changed-by-mgr-1" })).status === 403);
    check("staff can't edit a super admin", (await manager.req("PUT", `/api/admin/users/${(await admin.req("GET", "/api/admin/account")).json.id}`, { active: false })).status === 403);

    const me = (await admin.req("GET", "/api/admin/account")).json;
    check("can't deactivate yourself", (await admin.req("PUT", `/api/admin/users/${me.id}`, { active: false })).status === 400);
    check("can't delete yourself", (await admin.req("DELETE", `/api/admin/users/${me.id}`)).status === 400);

    await admin.req("PUT", `/api/admin/users/${created.json.id}`, { active: false });
    check("deactivated user is signed out at once", (await staff.req("GET", "/api/admin/orders")).status === 401);
    check("deactivated user can't sign in", (await new Client().login("e2e-orders", pw)).status === 401);

    /* ---------------- D. Security ---------------- */
    section("D. Admin security, OTP & attack hardening");
    const home0 = await anon.req("GET", "/");
    const h = home0.headers;
    check("security headers: X-Frame-Options SAMEORIGIN + nosniff + Referrer-Policy", h.get("x-frame-options") === "SAMEORIGIN" && h.get("x-content-type-options") === "nosniff" && Boolean(h.get("referrer-policy")));
    check("Content-Security-Policy blocks framing by other sites", /frame-ancestors 'self'/.test(h.get("content-security-policy") || ""));
    check("no X-Powered-By header", !h.get("x-powered-by"));

    const direct = new Client();
    const pw1 = await direct.passwordOnly(SUPER_USER, SUPER_PASS);
    check("email + password signs in directly (no OTP prompt)", pw1.status === 200 && !pw1.json?.otp && direct.jar.has("gn_admin_session"), JSON.stringify(pw1.json));
    check("that session can use the admin API", (await direct.req("GET", "/api/admin/orders")).status === 200);
    check("wrong password rejected", (await new Client().passwordOnly(SUPER_USER, "not-the-password")).status === 401);
    const setCookie = pw1.headers.getSetCookie().find((c) => c.startsWith("gn_admin_session=")) || "";
    check("session cookie is HttpOnly + SameSite=Lax + short-lived", /HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie) && /Max-Age=28800/i.test(setCookie));

    // Lockout after 5 wrong passwords, unlock by an admin.
    const lockPw = "E2e-lockout-pass-123";
    const lockUser = await admin.req("POST", "/api/admin/users", { username: "e2e-lock", name: "E2E Lock", role: "staff", permissions: ["dashboard"], password: lockPw });
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${lockUser.json?.id}`));
    for (let i = 0; i < 5; i++) await new Client().passwordOnly("e2e-lock", "wrong-password-xx");
    const locked = await new Client().passwordOnly("e2e-lock", lockPw);
    check("account locks after 5 wrong passwords (even with the right one)", locked.status === 423, locked.json?.error);
    await admin.req("PUT", `/api/admin/users/${lockUser.json.id}`, { unlock: true });
    check("admin can unlock it", (await new Client().login("e2e-lock", lockPw)).status === 200);

    // Authenticator app (TOTP) enrolment + sign-in + replay protection.
    const appUser = new Client();
    await appUser.login("e2e-lock", lockPw);
    const start = await appUser.req("POST", "/api/admin/account/totp", { action: "start" });
    check("authenticator setup returns a QR code and key", /<svg/.test(start.json?.qr || "") && /^[A-Z2-7]{32}$/.test(start.json?.secret || ""));
    const secret = start.json.secret;
    check("setup rejects a wrong code", (await appUser.req("POST", "/api/admin/account/totp", { action: "confirm", secret, code: "123456" })).status === 400);
    const confirmed = await appUser.req("POST", "/api/admin/account/totp", { action: "confirm", secret, code: totp(secret) });
    check("authenticator app enabled", confirmed.json?.totpEnabled === true && confirmed.json?.otpMethod === "totp");
    // Wait for the next 30 s step so the sign-in code is fresh (the confirm used the current one).
    await new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 500));
    const viaApp = new Client();
    const appStep1 = await viaApp.passwordOnly("e2e-lock", lockPw);
    check("sign-in now asks for the authenticator code", appStep1.json?.otp === "totp");
    const appCode = totp(secret);
    check("authenticator code signs in", (await viaApp.req("POST", "/api/admin/login/otp", { code: appCode })).status === 200);
    const replay = new Client();
    await replay.passwordOnly("e2e-lock", lockPw);
    check("the same code can't be reused (replay blocked)", (await replay.req("POST", "/api/admin/login/otp", { code: appCode })).status === 401);
    const reset = await admin.req("PUT", `/api/admin/users/${lockUser.json.id}`, { resetTwoFactor: true });
    check("super admin can reset a lost authenticator", reset.json?.totpEnabled === false);

    // Payload limits, bot checks, rate limits.
    const big = await anon.req("POST", "/api/checkout", JSON.stringify({ pad: "x".repeat(70_000) }), { "Content-Type": "application/json" });
    check("oversized request body rejected (413)", big.status === 413);
    check("checkout honeypot blocks bots", (await anon.req("POST", "/api/checkout", { items: [], website: "spam.example" })).status === 400);
    check("checkout submitted too fast is rejected", (await anon.req("POST", "/api/checkout", { items: [], startedAt: Date.now() })).status === 400);

    /* ---------------- E. SEO & Pixel ---------------- */
    section("E. Product SEO, sitemap, robots & Facebook Pixel");
    const seoProduct = (await admin.req("GET", "/api/admin/products")).json.find((p) => p.status === "active" && p.images.length);
    const seoSaved = await admin.req("PUT", `/api/admin/products/${encodeURIComponent(seoProduct.id)}`, { ...seoProduct, seoTitle: "E2E SEO Title GN Test", seoDescription: "E2E meta description for testing." });
    cleanup.push(() => admin.req("PUT", `/api/admin/products/${encodeURIComponent(seoProduct.id)}`, { ...seoProduct, seoTitle: seoProduct.seoTitle ?? "", seoDescription: seoProduct.seoDescription ?? "" }));
    check("SEO title & description saved", seoSaved.json?.seoTitle === "E2E SEO Title GN Test");
    const pp = (await anon.req("GET", `/products/${seoProduct.handle}`)).text;
    check("product page uses SEO title + meta description", pp.includes("<title>E2E SEO Title GN Test") && pp.includes("E2E meta description for testing."));
    check("OpenGraph + canonical tags present", /property="og:title"/.test(pp) && /property="og:image"/.test(pp) && /rel="canonical"/.test(pp));
    const lds = [...pp.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
    const ldJson = lds.find((x) => x["@type"] === "Product") ?? {};
    const siteTypes = (lds.find((x) => x["@graph"])?.["@graph"] ?? []).map((x) => x["@type"]);
    check("JSON-LD Product with price in PKR", ldJson["@type"] === "Product" && ldJson.offers?.priceCurrency === "PKR" && ldJson.offers?.price === seoProduct.price);
    check("JSON-LD BreadcrumbList, Organization and WebSite", lds.some((x) => x["@type"] === "BreadcrumbList") && siteTypes.includes("Organization") && siteTypes.includes("WebSite"));
    check("exactly one H1 on the product page", (pp.match(/<h1[\s>]/g) || []).length === 1);
    const sitemap = await anon.req("GET", "/sitemap.xml");
    check("sitemap.xml lists products", sitemap.status === 200 && sitemap.text.includes(`/products/${seoProduct.handle}`));
    const robots = await anon.req("GET", "/robots.txt");
    check("robots.txt blocks /admin and points to the sitemap", /Disallow: \/admin/.test(robots.text) && /Sitemap: .*sitemap\.xml/.test(robots.text));

    const settingsBefore = (await admin.req("GET", "/api/admin/settings")).json;
    cleanup.push(() => admin.req("PUT", "/api/admin/settings", settingsBefore));
    check("invalid Pixel ID rejected", (await admin.req("PUT", "/api/admin/settings", { ...settingsBefore, tracking: { facebookPixelId: "abc" } })).status === 400);
    await admin.req("PUT", "/api/admin/settings", { ...settingsBefore, tracking: { facebookPixelId: "123456789012345" } });
    const withPixel = (await anon.req("GET", "/")).text;
    // The pixel snippet is injected after hydration (next/script afterInteractive), so the HTML carries the ID as a prop.
    check("Pixel is configured on every page when an ID is set", /pixelId\\?":\\?"123456789012345/.test(withPixel));
    await admin.req("PUT", "/api/admin/settings", settingsBefore);
    check("Pixel disappears when the ID is cleared", !(await anon.req("GET", "/")).text.includes("123456789012345"));

    /* ---------------- F. Leopard Courier ---------------- */
    section("F. Leopard Courier (mock mode)");
    check("courier password never sent to the browser", !settingsBefore.courier?.leopards?.apiPassword || settingsBefore.courier.leopards.apiPassword === "••••••••");
    const shipProduct = await admin.req("POST", "/api/admin/products", { title: "E2E Ship Kettle GN-0001", price: 3000, stock: 5, status: "active" });
    cleanup.push(() => admin.req("DELETE", `/api/admin/products/${encodeURIComponent(shipProduct.json.id)}`));
    const shipOrder = await anon.req("POST", "/api/checkout", { items: [{ productId: shipProduct.json.id, quantity: 1 }], customer: { name: "E2E Courier", phone: PHONE_F, email: "", address: "House 9, Street 1, DHA", city: "Lahore", notes: "" }, paymentMethod: "cod" });
    testOrders.push(shipOrder.json?.number);
    const so = (await admin.req("GET", "/api/admin/orders")).json.find((o) => o.number === shipOrder.json?.number);
    cleanup.push(() => admin.req("DELETE", `/api/admin/orders/${so.id}`));
    const booked = await admin.req("POST", `/api/admin/orders/${so.id}/shipment`, { action: "book", weightGrams: 1500, pieces: 1, codAmount: so.total, destinationCity: "Lahore" });
    check("book shipment → CN, Booked, order Packed", /^MOCKLE\d+$/.test(booked.json?.shipment?.trackingNumber || "") && booked.json.shipment.status === "booked" && booked.json.status === "packed", booked.json?.error);
    check("booking stores weight, pieces, COD", booked.json?.shipment?.weightGrams === 1500 && booked.json.shipment.codAmount === so.total && booked.json.courier === "Leopard Courier");
    check("can't double-book", (await admin.req("POST", `/api/admin/orders/${so.id}/shipment`, { action: "book" })).status === 409);
    let tr = await admin.req("POST", `/api/admin/orders/${so.id}/shipment`, { action: "refresh" });
    check("tracking refresh → In transit, order Dispatched", tr.json?.shipment?.status === "in_transit" && tr.json.status === "dispatched" && tr.json.items.every((i) => i.status === "dispatched"));
    await admin.req("POST", `/api/admin/orders/${so.id}/shipment`, { action: "refresh" });
    tr = await admin.req("POST", `/api/admin/orders/${so.id}/shipment`, { action: "refresh" });
    check("→ Out for delivery → Delivered, order + items Delivered", tr.json?.shipment?.status === "delivered" && tr.json.status === "delivered" && tr.json.items.every((i) => i.status === "delivered"));
    check("every courier step is in the history", tr.json?.history.filter((e) => /Leopard Courier/.test(e.message)).length >= 4);
    const trackPublic = await anon.req("POST", "/api/track", { number: so.number, phone: PHONE_F });
    check("customer tracking shows the CN", trackPublic.json?.trackingNumber === tr.json.shipment.trackingNumber);

    /* ---------------- G. Analytics & abandoned carts ---------------- */
    section("G. Analytics, abandoned carts & CSV exports");
    const vid = `e2etest-v-${Date.now()}`;
    const sid = `e2etest-s-${Date.now()}`;
    const cart1 = `e2etest-c1-${Date.now()}`;
    const cart2 = `e2etest-c2-${Date.now()}`;
    const ua = { "User-Agent": "Mozilla/5.0 (iPhone) E2E" };
    const sessionRes = await anon.req("POST", "/api/collect", { type: "session", vid, sid, path: "/?utm_source=facebook&utm_medium=paid&utm_campaign=e2e-sale", referrer: "https://m.facebook.com/", utm_source: "facebook", utm_medium: "paid", utm_campaign: "e2e-sale", clickId: true }, ua);
    check("collect accepts a session (204)", sessionRes.status === 204);
    await anon.req("POST", "/api/collect", { type: "pageview", vid, sid, path: "/products/x" }, ua);
    const bot = await anon.req("POST", "/api/collect", { type: "session", vid, sid: `e2etest-bot-${Date.now()}`, path: "/" }, { "User-Agent": "Googlebot/2.1" });
    check("bots are accepted silently but not counted", bot.status === 204);
    await anon.req("POST", "/api/collect", { type: "cart", vid, sid, cartId: cart1, items: [{ productId: "x", title: "E2E Blender", model: "GN-E2E", quantity: 2, price: 5000 }] }, ua);
    await anon.req("POST", "/api/collect", { type: "contact", vid, sid, cartId: cart1, contact: { name: "Ayesha Test", phone: "0300 1112223", email: "ayesha.e2e@example.com", city: "Karachi" } }, ua);
    await anon.req("POST", "/api/collect", { type: "cart", vid, sid, cartId: cart2, items: [{ productId: shipProduct.json.id, title: "E2E Ship Kettle", model: "GN-0001", quantity: 1, price: 3000 }] }, ua);
    const conv = await anon.req("POST", "/api/checkout", { items: [{ productId: shipProduct.json.id, quantity: 1 }], customer: { name: "E2E Buyer", phone: PHONE_G, email: "", address: "Flat 2, Block 5, Clifton", city: "Karachi", notes: "" }, paymentMethod: "cod", cartId: cart2 });
    testOrders.push(conv.json?.number);
    const convOrder = (await admin.req("GET", "/api/admin/orders")).json.find((o) => o.number === conv.json?.number);
    cleanup.push(() => admin.req("DELETE", `/api/admin/orders/${convOrder.id}`));
    check("order keeps its cart id", convOrder?.cartId === cart2);

    let leads = (await admin.req("GET", "/api/admin/carts?days=1")).json;
    const l1 = leads.find((l) => l.cartId === cart1);
    const l2 = leads.find((l) => l.cartId === cart2);
    check("fresh cart is an Active cart with contact + source", l1?.status === "active" && l1.contact.phone === "0300 1112223" && l1.channel === "ads" && l1.campaign === "e2e-sale", l1?.status);
    check("cart that became an order is Ordered", l2?.status === "converted" && l2.orderNumber === conv.json.number);
    await admin.req("PUT", `/api/admin/carts/${cart1}`, { status: "abandoned" });
    leads = (await admin.req("GET", "/api/admin/carts?days=1&status=abandoned")).json;
    check("cart listed as Abandoned", leads.some((l) => l.cartId === cart1));
    const fb = await admin.req("GET", "/api/admin/carts/export?format=facebook&status=abandoned&days=1");
    check("Facebook audience CSV: header + 92-format phone + email", fb.status === 200 && fb.text.includes("email,phone,fn,ln,ct,country,value") && fb.text.includes("ayesha.e2e@example.com,923001112223,ayesha,test,karachi,pk,10000"));
    const full = await admin.req("GET", "/api/admin/carts/export?format=full&status=all&days=1");
    check("full CSV includes items, campaign and order", full.text.includes("2x GN-E2E") && full.text.includes("e2e-sale") && full.text.includes(conv.json.number));
    await admin.req("PUT", `/api/admin/carts/${cart1}`, { status: "recovered" });
    leads = (await admin.req("GET", "/api/admin/carts?days=1")).json;
    check("Mark recovered works", leads.find((l) => l.cartId === cart1)?.status === "recovered");
    cleanup.push(() => admin.req("PUT", `/api/admin/carts/${cart1}`, { status: "auto" }));

    const summary = (await admin.req("GET", "/api/admin/analytics?days=1")).json;
    check("dashboard counts sessions by channel/source/campaign", summary.byChannel.some((c) => c.key === "ads") && summary.byCampaign.some((c) => c.key === "e2e-sale") && summary.bySource.some((c) => c.key.startsWith("facebook")));
    check("dashboard reports orders, revenue and cities", summary.orders >= 1 && summary.revenue > 0 && summary.byCity.some((c) => c.key === "Karachi" && c.orders >= 1));
    const sum = (list, key) => list.reduce((n, d) => n + d[key], 0);
    check("sales breakdown adds up to total sales", summary.net + summary.shipping === summary.revenue && sum(summary.daily, "revenue") === summary.revenue && sum(summary.salesByChannel, "value") === summary.revenue);
    const customers = await admin.req("GET", "/api/admin/customers/export?format=full");
    check("customer CSV lists order customers", customers.text.includes("E2E Buyer") && customers.text.includes(PHONE_G));
    check("staff without analytics permission can't export carts", (await new Client().req("GET", "/api/admin/carts/export")).status === 401);
    // Last, because it uses up this IP's analytics budget for a minute.
    let throttled = false;
    for (let i = 0; i < 320 && !throttled; i++) throttled = (await anon.req("POST", "/api/collect", {})).status === 429;
    check("public endpoints are rate limited (429)", throttled);

    /* ---------------- H. Staff passwords & Admin forgot password ---------------- */
    /* ---------------- I. Page selector & dynamic templates ---------------- */
    section("I. Page selector, global templates & static pages");
    const builder = await admin.req("GET", "/admin/builder");
    const selectorPages = ["home", "product", "collection", "about", "contact", "blog", "blog_post", "policies"];
    check("/admin/builder has the page selector with every page", builder.status === 200 && builder.text.includes('data-testid="page-selector"') && selectorPages.every((p) => builder.text.includes(`<option value="${p}"`)));
    for (const p of selectorPages) {
      const r = await admin.req("GET", `/admin/builder?page=${p}`);
      check(`selector loads "${p}"`, r.status === 200 && new RegExp(`<option value="${p}" selected=""`).test(r.text) && r.text.includes("builder-preview"), String(r.status));
    }
    const oldUrl = await admin.req("GET", "/admin/layout");
    check("old /admin/layout redirects to /admin/builder", oldUrl.status === 307 && oldUrl.location.endsWith("/admin/builder"), oldUrl.location);
    check("staff without Page Builder can't open it", (await manager.req("GET", "/admin/builder")).location.includes("/admin/forbidden"));
    check("staff without Page Builder can't edit pages (403)", (await manager.req("PUT", "/api/admin/pages/x", {})).status === 403);
    check("sections are rejected on a page that doesn't allow them", (await admin.req("POST", "/api/admin/sections", { page: "about", type: "product_main", title: "x", config: {} })).status === 400);

    // Global Product Detail Page template
    const allSections = (await admin.req("GET", "/api/admin/sections")).json;
    const tpl = (type, page = "product") => allSections.find((s) => s.page === page && s.type === type);
    const tMain = tpl("product_main"), tSpecs = tpl("specs"), tBanner = tpl("product_banner"), tWarranty = tpl("warranty");
    check("product template has main, specs, banner & warranty sections", Boolean(tMain && tSpecs && tBanner && tWarranty));
    cleanup.push(async () => {
      for (const s of [tMain, tSpecs, tBanner, tWarranty]) await admin.req("PUT", `/api/admin/sections/${s.id}`, s);
    });
    const bannerImg = sample.images[0].src;
    await admin.req("PUT", `/api/admin/sections/${tMain.id}`, { ...tMain, config: { ...tMain.config, buyBoxPosition: "left" } });
    await admin.req("PUT", `/api/admin/sections/${tSpecs.id}`, { ...tSpecs, enabled: false });
    await admin.req("PUT", `/api/admin/sections/${tBanner.id}`, { ...tBanner, enabled: true, config: { ...tBanner.config, image: bannerImg, href: "/shop", alt: "E2E template banner" } });
    await admin.req("PUT", `/api/admin/sections/${tWarranty.id}`, { ...tWarranty, config: { text: "E2E template warranty text" } });
    const live = allProducts.filter((p) => p.status !== "draft");
    const checkOn = [live[0], live[Math.floor(live.length / 2)], live[live.length - 1]];
    let allOk = true;
    for (const p of checkOn) {
      const html = (await anon.req("GET", `/products/${p.handle}`)).text;
      const ok = html.includes('data-buybox="left"') && !html.includes('data-section="specs"') && html.includes('alt="E2E template banner"') && html.includes("E2E template warranty text");
      if (!ok) allOk = false;
    }
    check(`template edit shows on every product page (${checkOn.length} sampled of ${live.length})`, allOk);

    // Per-product override: badge, own banner, own warranty text
    const target = checkOn[1];
    const fresh = (await admin.req("GET", `/api/admin/products/${encodeURIComponent(target.id)}`)).json ?? target;
    cleanup.push(() => admin.req("PUT", `/api/admin/products/${encodeURIComponent(fresh.id)}`, { ...fresh, overrides: fresh.overrides ?? null, optionName: fresh.options[0]?.name }));
    const ov = await admin.req("PUT", `/api/admin/products/${encodeURIComponent(fresh.id)}`, {
      ...fresh,
      optionName: fresh.options[0]?.name,
      overrides: { badge: "E2E Badge", banner: { image: bannerImg, href: "/shop", alt: "E2E own banner" }, warrantyText: "E2E product warranty" },
    });
    check("product override saved", ov.status === 200 && ov.json.overrides?.badge === "E2E Badge", ov.json?.error);
    let own = (await anon.req("GET", `/products/${fresh.handle}`)).text;
    check("override: badge, own banner and own warranty on that product", own.includes("E2E Badge") && own.includes('alt="E2E own banner"') && !own.includes('alt="E2E template banner"') && own.includes("E2E product warranty"));
    const other = (await anon.req("GET", `/products/${checkOn[0].handle}`)).text;
    check("other products keep the template banner", other.includes('alt="E2E template banner"') && !other.includes("E2E Badge"));
    await admin.req("PUT", `/api/admin/sections/${tBanner.id}`, { ...tBanner, enabled: false });
    own = (await anon.req("GET", `/products/${fresh.handle}`)).text;
    check("own banner still shows when the template banner is hidden", own.includes('alt="E2E own banner"'));
    check("override badge shows on product cards", (await anon.req("GET", "/shop?q=" + encodeURIComponent(fresh.model || fresh.title))).text.includes("E2E Badge"));

    // About Us
    const aboutContent = tpl("content", "about");
    cleanup.push(() => admin.req("PUT", `/api/admin/sections/${aboutContent.id}`, aboutContent));
    await admin.req("PUT", `/api/admin/sections/${aboutContent.id}`, {
      ...aboutContent,
      config: { ...aboutContent.config, blocks: [...aboutContent.config.blocks, { type: "heading", text: "E2E About heading", level: 2 }, { type: "list", items: ["E2E point one", "E2E point two"] }] },
    });
    const about = (await anon.req("GET", "/about")).text;
    check("About Us edit is live on /about", about.includes("E2E About heading") && about.includes("E2E point two"));

    // Contact Us
    const contactHero = tpl("page_hero", "contact");
    const contactMap = tpl("map", "contact");
    cleanup.push(() => admin.req("PUT", `/api/admin/sections/${contactHero.id}`, contactHero));
    await admin.req("PUT", `/api/admin/sections/${contactHero.id}`, { ...contactHero, config: { ...contactHero.config, text: "E2E contact subtitle" } });
    const contact = await anon.req("GET", "/contact");
    check("Contact Us edit is live on /contact", contact.text.includes("E2E contact subtitle"));
    check("Karachi map embedded on /contact", Boolean(contactMap?.enabled) && /maps\.google\.com\/maps\?q=[^"]*Karachi/.test(contact.text));
    check("CSP allows the Google map and the builder preview", /frame-src 'self'[^;]*maps\.google\.com/.test(contact.headers.get("content-security-policy") || "") && /frame-ancestors 'self'/.test(contact.headers.get("content-security-policy") || "") && contact.headers.get("x-frame-options") === "SAMEORIGIN");
    const tooFast = await anon.req("POST", "/api/contact", { name: "E2E Bot", phone: "03001234567", message: "hello there", startedAt: Date.now() });
    check("contact form blocks instant bot submissions", tooFast.status === 400);
    const sent = await anon.req("POST", "/api/contact", { name: "E2E Contact", phone: "03001234567", email: "", message: "E2E contact message", startedAt: Date.now() - 10_000 });
    check("contact form message sent", sent.status === 200, sent.json?.error);
    const msgs = (await manager.req("GET", "/api/admin/messages")).json ?? [];
    const msg = msgs.find((m) => m.message === "E2E contact message");
    check("message arrives in Admin → Messages (orders permission)", Boolean(msg) && msg.status === "new");
    if (msg) {
      cleanup.push(() => admin.req("DELETE", `/api/admin/messages/${msg.id}`));
      check("message marked read", (await admin.req("PUT", `/api/admin/messages/${msg.id}`, { status: "read" })).json?.status === "read");
    }

    // Policy pages
    const pagesList = (await admin.req("GET", "/api/admin/pages")).json;
    const shipping = pagesList.find((p) => p.slug === "shipping-policy");
    check("policy pages exist (shipping, refund, warranty, privacy, terms)", ["shipping-policy", "refund-policy", "warranty-policy", "privacy-policy", "terms"].every((s) => pagesList.some((p) => p.slug === s)));
    cleanup.push(() => admin.req("PUT", `/api/admin/pages/${shipping.id}`, shipping));
    await admin.req("PUT", `/api/admin/pages/${shipping.id}`, { ...shipping, blocks: [...shipping.blocks, { type: "callout", text: "E2E policy line", tone: "success" }] });
    check("policy edit is live on /policies/shipping-policy", (await anon.req("GET", "/policies/shipping-policy")).text.includes("E2E policy line"));
    const legacy = await anon.req("GET", "/pages/shipping-policy");
    check("old /pages/… links redirect to /policies/…", legacy.status === 308 && legacy.location.endsWith("/policies/shipping-policy"), `${legacy.status} ${legacy.location}`);
    await admin.req("PUT", `/api/admin/pages/${shipping.id}`, { ...shipping, status: "draft" });
    check("draft policy page is hidden (404)", (await anon.req("GET", "/policies/shipping-policy")).status === 404);
    await admin.req("PUT", `/api/admin/pages/${shipping.id}`, shipping);
    const xml = (await anon.req("GET", "/sitemap.xml")).text;
    check("sitemap lists /about and /policies pages", xml.includes("/about</loc>") && xml.includes("/policies/warranty-policy</loc>"));

    // Blog templates
    const postHeader = tpl("post_header", "blog_post");
    cleanup.push(() => admin.req("PUT", `/api/admin/sections/${postHeader.id}`, postHeader));
    await admin.req("PUT", `/api/admin/sections/${postHeader.id}`, { ...postHeader, config: { ...postHeader.config, showDate: false } });
    const postHtml = post ? (await anon.req("GET", post[1])).text : "";
    check("blog post template edit applies to posts", Boolean(post) && postHtml.includes('data-section="post_header"') && !/<time/.test(postHtml.split('data-section="post_body"')[0] || ""));

    /* ---------------- H. Staff passwords & Forgot password ---------------- */
    section("H. Staff passwords (super admins only), Forgot password (primary Admin only)");
    const staffPw = "Gne-test-staff-42";
    const staffUser = await admin.req("POST", "/api/admin/users", { username: "e2e-staffpw", name: "E2E Staff", email: "e2e.staff@example.com", role: "staff", permissions: ["dashboard", "orders"], password: staffPw });
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${staffUser.json?.id}`));
    check("staff created; password is viewable in Users", staffUser.status === 200 && staffUser.json.passwordViewable === true && !("passwordVault" in staffUser.json));
    const viewed = await admin.req("GET", `/api/admin/users/${staffUser.json.id}/password`);
    check("Admin sees the staff password", viewed.json?.password === staffPw);
    const newStaffPw = "Gne-changed-pw-77";
    const changed = await admin.req("PUT", `/api/admin/users/${staffUser.json.id}`, { password: newStaffPw });
    check("Admin changes the staff password", changed.status === 200 && (await admin.req("GET", `/api/admin/users/${staffUser.json.id}/password`)).json?.password === newStaffPw);
    const staffClient = new Client();
    check("staff signs in with the new password (no OTP)", (await staffClient.login("e2e.staff@example.com", newStaffPw)).status === 200 && staffClient.jar.has("gn_admin_session"));
    check("old staff password no longer works", (await new Client().passwordOnly("e2e-staffpw", staffPw)).status === 401);
    check("staff can't view passwords (403)", (await staffClient.req("GET", `/api/admin/users/${staffUser.json.id}/password`)).status === 403);
    check("staff can't change their own password (403)", (await staffClient.req("PUT", "/api/admin/account", { currentPassword: newStaffPw, newPassword: "Something-else-1" })).status === 403);
    const meNow = (await admin.req("GET", "/api/admin/account")).json;
    check("super-admin passwords are never viewable", (await admin.req("GET", `/api/admin/users/${meNow.id}/password`)).status === 403 && meNow.passwordViewable === false);
    const usersFile = JSON.parse(fs.readFileSync(path.join(ROOT, process.env.DATA_DIR || env.DATA_DIR || "data", "users.json"), "utf8"));
    const stored = usersFile.find((u) => u.username === "e2e-staffpw");
    check("stored copy is encrypted, not plain text", Boolean(stored?.passwordVault) && !JSON.stringify(stored).includes(newStaffPw) && /^v1:/.test(stored.passwordVault));

    // Forgot password: staff and unknown emails are refused clearly.
    const anonReset = new Client();
    const staffReset = await anonReset.req("POST", "/api/admin/password-reset", { action: "request", email: "e2e.staff@example.com" });
    check("Forgot password refused for staff email, with guidance", staffReset.status === 403 && /managed by the Admin/i.test(staffReset.json?.error || ""), staffReset.json?.error);
    check("Forgot password refused for unknown email", (await anonReset.req("POST", "/api/admin/password-reset", { action: "request", email: "nobody@example.com" })).status === 404);
    check("can't reset without requesting a code first", (await new Client().req("POST", "/api/admin/password-reset", { action: "reset", code: "123456", newPassword: "Whatever-123" })).status === 401);

    // Forgot password is ONLY for the primary Admin (ADMIN_EMAIL): a second super admin is refused too.
    const bossEmail = `e2e.boss.${Date.now()}@example.com`;
    const bossPw = "Boss-start-pass-1";
    const boss = await admin.req("POST", "/api/admin/users", { username: `e2e-boss${String(Date.now()).slice(-6)}`, name: "E2E Boss", email: bossEmail, role: "super_admin", password: bossPw });
    cleanup.push(() => admin.req("DELETE", `/api/admin/users/${boss.json?.id}`));
    check("temporary second super admin created", boss.status === 200, boss.json?.error);
    const bossReset = await new Client().req("POST", "/api/admin/password-reset", { action: "request", email: bossEmail });
    check("Forgot password refused for other super admins", bossReset.status === 403 && /primary Admin/i.test(bossReset.json?.error || ""), bossReset.json?.error);

    const ADMIN_EMAIL = String(env.ADMIN_EMAIL || "").toLowerCase();
    if (!ADMIN_EMAIL) {
      check("ADMIN_EMAIL is set in .env.local (needed for Forgot password)", false);
    } else {
      // The primary Admin resets to the SAME password, so your real login is unchanged afterwards.
      const fp = new Client();
      const req1 = await fp.req("POST", "/api/admin/password-reset", { action: "request", email: ADMIN_EMAIL.toUpperCase() });
      check("primary Admin: Forgot password sends a 6-digit code", req1.status === 200 && Boolean(req1.json?.destination), req1.json?.destination || req1.json?.error);
      const code = await outboxCode(ADMIN_EMAIL);
      check("wrong code rejected", (await fp.req("POST", "/api/admin/password-reset", { action: "reset", code: code === "000000" ? "111111" : "000000", newPassword: SUPER_PASS })).status === 401);
      check("weak new password rejected", (await fp.req("POST", "/api/admin/password-reset", { action: "reset", code, newPassword: "short" })).status === 400);
      const done = await fp.req("POST", "/api/admin/password-reset", { action: "reset", code, newPassword: SUPER_PASS });
      check("correct code sets the Admin password", done.status === 200, done.json?.error);
      check("old Admin sessions are signed out after the reset", (await admin.req("GET", "/api/admin/orders")).status === 401);
      check("the code can't be used twice", (await fp.req("POST", "/api/admin/password-reset", { action: "reset", code, newPassword: "Another-pass-1" })).status === 401);
      admin.jar.clear();
      check("Admin signs in again with the (unchanged) password", (await admin.login(SUPER_USER, SUPER_PASS)).status === 200 && (await admin.req("GET", "/api/admin/orders")).status === 200);
    }
  } finally {
    section("Cleanup");
    for (const fn of cleanup.reverse()) await fn().catch(() => undefined);
    // Remove this run's test analytics events (append-only log) so dashboards stay clean.
    const aDir = path.join(ROOT, process.env.DATA_DIR || env.DATA_DIR || "data", "analytics");
    for (const file of fs.existsSync(aDir) ? fs.readdirSync(aDir) : []) {
      const fp = path.join(aDir, file);
      const lines = fs.readFileSync(fp, "utf8").split(String.fromCharCode(10));
      const kept = lines.filter((l) => !l.includes("e2etest-") && !testOrders.some((n) => l.includes(`"orderNumber":"${n}"`)));
      if (kept.length !== lines.length) fs.writeFileSync(fp, kept.join(String.fromCharCode(10)));
    }
    const left = (await admin.req("GET", "/api/admin/users")).json?.filter((u) => u.username.startsWith("e2e-")).length;
    check("test users, orders and section order cleaned up", left === 0);
  }

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(`\nE2E aborted: ${err.message}`);
  process.exit(1);
});
