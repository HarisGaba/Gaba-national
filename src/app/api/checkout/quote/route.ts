import { store } from "@/lib/store";
import { clientIp, handle, rateLimit } from "@/lib/api";
import { priceCart } from "@/lib/orders";

/** POST { items, couponCode } → server-side prices, delivery, discount and any problems. */
export async function POST(req: Request) {
  return handle(async () => {
    rateLimit(`quote:${clientIp(req)}`, 600, 10 * 60_000);
    const body = (await req.json()) as { items?: unknown; couponCode?: unknown };
    const [products, settings] = await Promise.all([store.list("products"), store.getSettings()]);
    return priceCart(body.items, body.couponCode, products, settings.checkout);
  });
}
