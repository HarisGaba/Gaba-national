import { clientIp, handle, rateLimit, readJson } from "@/lib/api";
import { placeOrder } from "@/lib/orders";
import { StoreError } from "@/lib/store";

/** Fastest a real person fills in the checkout form. */
const MIN_FILL_MS = 3_000;

/** POST { items, customer, paymentMethod, couponCode, cartId, startedAt, website } → creates the order. */
export async function POST(req: Request) {
  return handle(async () => {
    // Generous per-IP: Pakistani mobile networks put many customers behind one IP (CGNAT). Abuse is capped per phone below.
    rateLimit(`checkout:${clientIp(req)}`, Number(process.env.RATE_LIMIT_CHECKOUT_PER_10MIN || 30), 10 * 60_000);
    const body = await readJson<{
      items?: unknown;
      customer?: { phone?: string };
      paymentMethod?: unknown;
      couponCode?: unknown;
      cartId?: unknown;
      startedAt?: unknown;
      website?: unknown;
    }>(req, 16_000);

    // Bot checks: a hidden honeypot field humans never fill, and a minimum fill time.
    if (body.website) throw new StoreError("Your order couldn't be placed. Please try again.", 400);
    const started = Number(body.startedAt);
    if (Number.isFinite(started) && started > 0 && Date.now() - started < MIN_FILL_MS) {
      throw new StoreError("That was fast! Please check your details and press Place order again.", 400);
    }
    const phone = String(body.customer?.phone || "").replace(/[^0-9]/g, "").slice(-10);
    if (phone) rateLimit(`checkout-phone:${phone}`, 5, 60 * 60_000);

    const order = await placeOrder(body);
    return { number: order.number, token: order.accessToken, total: order.total, items: order.items.map((i) => ({ id: i.model || i.productId, quantity: i.quantity, price: i.unitPrice })) };
  });
}
