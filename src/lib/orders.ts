import "server-only";
import { randomBytes } from "node:crypto";
import { store, StoreError } from "@/lib/store";
import { formatPrice, uid } from "@/lib/utils";
import { refreshStorefront } from "@/lib/api";
import { recordServerEvent } from "@/lib/analytics";
import { ITEM_STATUS_LABEL, ORDER_STATUS_LABEL } from "@/lib/order-labels";
export { ITEM_STATUS_LABEL, ORDER_STATUS_LABEL };
import {
  ITEM_STATUSES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type CheckoutSettings,
  type ItemStatus,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type Product,
} from "@/types/catalog";

/** Item status that matches an order status when "apply to all items" is used. */
const ITEM_STATUS_FOR_ORDER: Partial<Record<OrderStatus, ItemStatus>> = {
  processing: "processing",
  packed: "packed",
  dispatched: "dispatched",
  delivered: "delivered",
  cancelled: "cancelled",
  refunded: "returned",
};

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

export interface CartInputLine {
  productId: string;
  variantId?: string | null;
  /** Admin colour swatch name, if the product uses swatches */
  option?: string | null;
  quantity: number;
}

export interface QuoteLine {
  productId: string;
  handle: string;
  title: string;
  model: string | null;
  variantId: string | null;
  variantTitle: string | null;
  image: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Quote {
  lines: QuoteLine[];
  problems: string[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  couponMessage: string | null;
  shipping: number;
  total: number;
}

function parseLines(input: unknown): CartInputLine[] {
  if (!Array.isArray(input) || input.length === 0) throw new StoreError("Your cart is empty");
  if (input.length > 50) throw new StoreError("Too many items in one order");
  return input.map((raw) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const quantity = Math.floor(Number(r.quantity));
    if (!r.productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 99) throw new StoreError("Invalid cart item");
    return {
      productId: String(r.productId),
      variantId: r.variantId ? String(r.variantId) : null,
      option: r.option ? String(r.option).slice(0, 60) : null,
      quantity,
    };
  });
}

/** Price a cart from server data only; never trusts client prices. */
export function priceCart(rawLines: unknown, couponCode: unknown, products: Product[], checkout: CheckoutSettings): Quote {
  const input = parseLines(rawLines);
  const byId = new Map(products.map((p) => [p.id, p]));
  const problems: string[] = [];
  const lines: QuoteLine[] = [];
  const wanted = new Map<string, number>();

  for (const line of input) {
    const p = byId.get(line.productId);
    if (!p || p.status === "draft") {
      problems.push("An item in your cart is no longer available. Please remove it.");
      continue;
    }
    const variant = line.variantId ? p.variants.find((v) => v.id === line.variantId) : p.variants.length === 1 ? p.variants[0] : undefined;
    if (line.variantId && !variant) {
      problems.push(`${p.title}: the selected option is no longer available.`);
      continue;
    }
    if (!variant && p.variants.length > 1) {
      problems.push(`${p.title}: please choose an option.`);
      continue;
    }
    if (line.option && !p.swatches.some((s) => s.name === line.option)) {
      problems.push(`${p.title}: the selected colour is no longer available.`);
      continue;
    }
    if (!p.available || (variant && !variant.available)) {
      problems.push(`${p.title} is sold out.`);
      continue;
    }
    const total = (wanted.get(p.id) ?? 0) + line.quantity;
    wanted.set(p.id, total);
    if (typeof p.stock === "number" && total > p.stock) {
      problems.push(`${p.title}: only ${p.stock} left in stock.`);
      continue;
    }
    const unitPrice = variant?.price ?? p.price;
    if (!(unitPrice > 0)) {
      problems.push(`${p.title} has no online price yet. Please call us to order it.`);
      continue;
    }
    const variantTitle = line.option || (variant && variant.title !== "Default Title" ? variant.title : null);
    lines.push({
      productId: p.id,
      handle: p.handle,
      title: p.title,
      model: p.model,
      variantId: variant?.id ?? null,
      variantTitle,
      image: variant?.imageSrc || p.images[0]?.src || null,
      unitPrice,
      quantity: line.quantity,
      lineTotal: unitPrice * line.quantity,
    });
  }

  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  let discount = 0;
  let appliedCode: string | null = null;
  let couponMessage: string | null = null;
  const code = String(couponCode ?? "").trim().toUpperCase();
  if (code) {
    const coupon = checkout.coupons.find((c) => c.active && c.code === code);
    if (!coupon) couponMessage = "This coupon code isn't valid.";
    else if (subtotal < coupon.minSubtotal) couponMessage = `This coupon needs a subtotal of at least ${formatPrice(coupon.minSubtotal)}.`;
    else {
      discount = Math.min(subtotal, coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value);
      appliedCode = coupon.code;
      couponMessage = `Coupon ${coupon.code} applied.`;
    }
  }
  const afterDiscount = subtotal - discount;
  const shipping = lines.length === 0 ? 0 : checkout.freeShippingOver !== null && afterDiscount >= checkout.freeShippingOver ? 0 : checkout.shippingFee;
  return { lines, problems, subtotal, discount, couponCode: appliedCode, couponMessage, shipping, total: afterDiscount + shipping };
}

/* ------------------------------------------------------------------ */
/* Placing an order                                                    */
/* ------------------------------------------------------------------ */

export interface CustomerInput {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes: string;
}

export function normalizeCustomer(input: unknown): CustomerInput {
  const r = (input ?? {}) as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const name = s(r.name, 80);
  const phone = s(r.phone, 20);
  const email = s(r.email, 200).toLowerCase();
  const address = typeof r.address === "string" ? r.address.trim().slice(0, 400) : "";
  const city = s(r.city, 60);
  const notes = typeof r.notes === "string" ? r.notes.trim().slice(0, 500) : "";
  if (name.length < 2) throw new StoreError("Please enter your full name");
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.length < 10 || digits.length > 13) throw new StoreError("Please enter a valid phone number, e.g. 0300 1234567");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new StoreError("Please enter a valid email address or leave it empty");
  if (address.length < 8) throw new StoreError("Please enter your full delivery address");
  if (city.length < 2) throw new StoreError("Please enter your city");
  return { name, phone, email, address, city, notes };
}

/** Phone numbers compared by their last 10 digits (0300…, +92300…, 92300… all match). */
export function samePhone(a: string, b: string): boolean {
  const tail = (x: string) => x.replace(/[^0-9]/g, "").slice(-10);
  return tail(a).length === 10 && tail(a) === tail(b);
}

export async function placeOrder(body: { items?: unknown; customer?: unknown; paymentMethod?: unknown; couponCode?: unknown; cartId?: unknown }): Promise<Order> {
  const cartId = typeof body.cartId === "string" && /^[a-z0-9-]{8,64}$/i.test(body.cartId) ? body.cartId : undefined;
  const settings = await store.getSettings();
  const customer = normalizeCustomer(body.customer);
  const paymentMethod = String(body.paymentMethod) as PaymentMethod;
  if (!PAYMENT_METHODS.includes(paymentMethod) || !settings.checkout.payments[paymentMethod].enabled) {
    throw new StoreError("Please choose an available payment method");
  }

  // 1. Re-price and reserve stock atomically against the latest product data.
  const quote = await store.transaction("products", (products) => {
    const q = priceCart(body.items, body.couponCode, products, settings.checkout);
    if (q.problems.length) throw new StoreError(q.problems.join(" "), 409);
    if (!q.lines.length) throw new StoreError("Your cart is empty");
    const qty = new Map<string, number>();
    q.lines.forEach((l) => qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.quantity));
    let soldOut = false;
    const items = products.map((p) => {
      const n = qty.get(p.id);
      if (!n || typeof p.stock !== "number") return p;
      const stock = p.stock - n;
      if (stock <= 0) soldOut = true;
      return { ...p, stock, available: stock > 0 ? p.available : false };
    });
    return { items, result: { ...q, soldOut } };
  });
  // Cached storefront pages must stop offering a product that just sold out.
  if (quote.soldOut) refreshStorefront();

  // 2. Create the order with the next number for this year.
  const now = new Date().toISOString();
  const year = now.slice(0, 4);
  const prefix = `${settings.checkout.orderPrefix}-${year}-`;
  const items: OrderItem[] = quote.lines.map((l) => ({ id: uid("item"), ...l, status: "pending", courier: "", trackingNumber: "", updatedAt: now }));
  let created: Order;
  try {
    created = await store.transaction("orders", (orders) => {
      const seq = orders.filter((o) => o.number.startsWith(prefix)).reduce((max, o) => Math.max(max, Number(o.number.slice(prefix.length)) || 0), 0) + 1;
      const order: Order = {
        id: uid("ord"),
        number: `${prefix}${String(seq).padStart(4, "0")}`,
        accessToken: randomBytes(18).toString("base64url"),
        createdAt: now,
        updatedAt: now,
        customer,
        paymentMethod,
        paymentStatus: "unpaid",
        status: "pending",
        courier: "",
        trackingNumber: "",
        items,
        subtotal: quote.subtotal,
        shipping: quote.shipping,
        discount: quote.discount,
        couponCode: quote.couponCode,
        total: quote.total,
        adminNotes: "",
        timeline: { pending: now },
        history: [{ at: now, by: "customer", message: `Order placed (${settings.checkout.payments[paymentMethod].label}, ${formatPrice(quote.total)})` }],
        cartId,
      };
      return { items: [...orders, order], result: order };
    });
  } catch (err) {
    await adjustStock(quote.lines, +1); // give the reserved stock back
    throw err;
  }
  await recordServerEvent({ type: "order", cartId, orderNumber: created.number, value: created.total, city: created.customer.city }).catch(() => undefined);
  return created;
}

/** Add (+1) or remove (-1) the line quantities to/from tracked product stock. */
async function adjustStock(lines: { productId: string; quantity: number }[], direction: 1 | -1) {
  const qty = new Map<string, number>();
  lines.forEach((l) => qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.quantity));
  await store.transaction("products", (products) => ({
    items: products.map((p) => {
      const n = qty.get(p.id);
      if (!n || typeof p.stock !== "number") return p;
      const stock = Math.max(0, p.stock + direction * n);
      return { ...p, stock, available: stock > 0 };
    }),
    result: null,
  }));
  refreshStorefront();
}

/* ------------------------------------------------------------------ */
/* Admin updates                                                       */
/* ------------------------------------------------------------------ */

export interface OrderUpdateInput {
  status?: OrderStatus;
  paymentStatus?: Order["paymentStatus"];
  courier?: string;
  trackingNumber?: string;
  adminNotes?: string;
  customer?: Partial<CustomerInput>;
  items?: { id: string; status?: ItemStatus; courier?: string; trackingNumber?: string }[];
  /** Also set every item to the matching status */
  applyToItems?: boolean;
  /** Free-text note added to the history */
  note?: string;
}

export async function updateOrder(id: string, input: OrderUpdateInput, actor: string): Promise<Order> {
  const pending: { restore: OrderItem[] | null } = { restore: null };
  const saved = await store.transaction("orders", (orders) => {
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new StoreError("Order not found", 404);
    const before = orders[idx];
    const o: Order = structuredClone(before);
    const now = new Date().toISOString();
    const log = (message: string) => o.history.push({ at: now, by: actor, message });
    const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

    if (input.status !== undefined && input.status !== o.status) {
      if (!ORDER_STATUSES.includes(input.status)) throw new StoreError("Unknown order status");
      log(`Status: ${ORDER_STATUS_LABEL[o.status]} → ${ORDER_STATUS_LABEL[input.status]}`);
      o.status = input.status;
      o.timeline[input.status] ??= now;
    }
    if (input.paymentStatus !== undefined && input.paymentStatus !== o.paymentStatus) {
      if (!PAYMENT_STATUSES.includes(input.paymentStatus)) throw new StoreError("Unknown payment status");
      log(`Payment: ${o.paymentStatus} → ${input.paymentStatus}`);
      o.paymentStatus = input.paymentStatus;
    }
    if (input.courier !== undefined && text(input.courier, 60) !== o.courier) {
      o.courier = text(input.courier, 60);
      log(`Courier set to ${o.courier || "(none)"}`);
    }
    if (input.trackingNumber !== undefined && text(input.trackingNumber, 80) !== o.trackingNumber) {
      o.trackingNumber = text(input.trackingNumber, 80);
      log(`Tracking number set to ${o.trackingNumber || "(none)"}`);
    }
    if (input.adminNotes !== undefined) o.adminNotes = text(input.adminNotes, 4000);
    if (input.customer) {
      const merged = normalizeCustomer({ ...o.customer, ...input.customer });
      if (JSON.stringify(merged) !== JSON.stringify(o.customer)) {
        o.customer = merged;
        log("Customer details updated");
      }
    }

    for (const change of input.items ?? []) {
      const item = o.items.find((i) => i.id === change.id);
      if (!item) throw new StoreError("Order item not found", 404);
      const label = item.model || item.title;
      if (change.status !== undefined && change.status !== item.status) {
        if (!ITEM_STATUSES.includes(change.status)) throw new StoreError("Unknown item status");
        log(`Item ${label}: ${ITEM_STATUS_LABEL[item.status]} → ${ITEM_STATUS_LABEL[change.status]}`);
        item.status = change.status;
        item.updatedAt = now;
      }
      if (change.courier !== undefined && text(change.courier, 60) !== item.courier) {
        item.courier = text(change.courier, 60);
        item.updatedAt = now;
      }
      if (change.trackingNumber !== undefined && text(change.trackingNumber, 80) !== item.trackingNumber) {
        item.trackingNumber = text(change.trackingNumber, 80);
        item.updatedAt = now;
        log(`Item ${label}: tracking ${item.trackingNumber || "(none)"}`);
      }
    }

    if (input.applyToItems) {
      const target = ITEM_STATUS_FOR_ORDER[o.status];
      if (target) {
        for (const item of o.items) {
          if (item.status === target || (item.status === "cancelled" && target !== "cancelled")) continue;
          item.status = target;
          item.updatedAt = now;
          if (o.trackingNumber && !item.trackingNumber) item.trackingNumber = o.trackingNumber;
          if (o.courier && !item.courier) item.courier = o.courier;
        }
        log(`All items set to ${ITEM_STATUS_LABEL[target]}`);
      }
    }

    const note = text(input.note, 1000);
    if (note) log(`Note: ${note}`);

    // Return stock once when the whole order is cancelled or refunded.
    if ((o.status === "cancelled" || o.status === "refunded") && !o.stockRestored) {
      o.stockRestored = true;
      pending.restore = o.items;
      log("Stock returned to inventory");
    }

    if (JSON.stringify(o) === JSON.stringify(before)) return { items: orders, result: before };
    o.updatedAt = now;
    const next = [...orders];
    next[idx] = o;
    return { items: next, result: o };
  });
  if (pending.restore) await adjustStock(pending.restore, +1);
  return saved;
}

/** Fulfillment summary like "1 of 3 delivered". */
export function fulfillmentSummary(order: Order): string {
  const live = order.items.filter((i) => i.status !== "cancelled" && i.status !== "returned");
  if (!live.length) return "All items cancelled";
  const delivered = live.filter((i) => i.status === "delivered").length;
  const dispatched = live.filter((i) => i.status === "dispatched").length;
  if (delivered === live.length) return "All delivered";
  if (delivered) return `${delivered} of ${live.length} delivered`;
  if (dispatched === live.length) return "All dispatched";
  if (dispatched) return `${dispatched} of ${live.length} dispatched`;
  return "Unfulfilled";
}

/** Customer-safe view of an order (no admin notes or internal history). */
export function publicOrder(order: Order, opts: { full: boolean }) {
  return {
    number: order.number,
    createdAt: order.createdAt,
    status: order.status,
    statusLabel: ORDER_STATUS_LABEL[order.status],
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    courier: order.courier,
    trackingNumber: order.trackingNumber,
    timeline: order.timeline,
    items: order.items.map((i) => ({
      title: i.title,
      model: i.model,
      variantTitle: i.variantTitle,
      image: i.image,
      handle: i.handle,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      status: i.status,
      statusLabel: ITEM_STATUS_LABEL[i.status],
      courier: i.courier,
      trackingNumber: i.trackingNumber,
    })),
    subtotal: order.subtotal,
    shipping: order.shipping,
    discount: order.discount,
    couponCode: order.couponCode,
    total: order.total,
    customer: opts.full
      ? order.customer
      : { name: order.customer.name.split(" ")[0], city: order.customer.city, phone: "", email: "", address: "", notes: "" },
  };
}
export type PublicOrder = ReturnType<typeof publicOrder>;
