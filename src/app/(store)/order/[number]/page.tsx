import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { safeEqual } from "@/lib/auth";
import { publicOrder } from "@/lib/orders";
import { getSettings } from "@/lib/content";
import { OrderView } from "@/components/orders/OrderView";
import { PurchaseEvent } from "@/components/orders/PurchaseEvent";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

/** Receipt page. The secret ?t= token from checkout is required, so order links can't be guessed. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ number }, { t }] = await Promise.all([params, searchParams]);
  const order = (await store.list("orders")).find((o) => o.number === decodeURIComponent(number));
  if (!order || !t || !safeEqual(t, order.accessToken)) notFound();
  const settings = await getSettings();
  const pay = settings.checkout.payments[order.paymentMethod];

  return (
    <div className="container-page max-w-3xl py-10">
      <div className="mb-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <Icon name="check" size={28} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">Thank you, {order.customer.name.split(" ")[0]}!</h1>
        <p className="mt-2 text-ink-soft">
          Your order <strong>{order.number}</strong> has been received. We&apos;ll call {order.customer.phone} to confirm before dispatch.
        </p>
        <p className="mt-1 text-xs text-muted">Bookmark this page to check your order status, or use Track Order with your order number and phone.</p>
      </div>
      <PurchaseEvent
        orderNumber={order.number}
        value={order.total}
        contents={order.items.map((i) => ({ id: i.model || i.productId, quantity: i.quantity, item_price: i.unitPrice }))}
      />
      <OrderView order={publicOrder(order, { full: true })} paymentInstructions={{ label: pay.label, text: pay.instructions }} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-5 text-sm">
          <p className="font-semibold">Delivery to</p>
          <p className="mt-1 text-ink-soft">
            {order.customer.name}
            <br />
            {order.customer.address}
            <br />
            {order.customer.city} · {order.customer.phone}
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2">
          <Link href="/shop" className="btn-brand">
            Continue shopping
          </Link>
          <Link href="/track" className="btn-outline">
            Track an order
          </Link>
        </div>
      </div>
    </div>
  );
}
