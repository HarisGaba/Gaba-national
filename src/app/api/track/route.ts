import { store, StoreError } from "@/lib/store";
import { clientIp, handle, rateLimit } from "@/lib/api";
import { publicOrder, samePhone } from "@/lib/orders";

/** POST { number, phone } → customer-safe order status (needs the phone used on the order). */
export async function POST(req: Request) {
  return handle(async () => {
    rateLimit(`track:${clientIp(req)}`, 20, 10 * 60_000);
    const { number, phone } = (await req.json()) as { number?: string; phone?: string };
    const wanted = String(number || "").trim().toUpperCase();
    const order = (await store.list("orders")).find((o) => o.number === wanted);
    if (!order || !samePhone(order.customer.phone, String(phone || ""))) {
      throw new StoreError("We couldn't find an order with that number and phone number.", 404);
    }
    return publicOrder(order, { full: false });
  });
}
