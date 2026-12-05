import type { PublicOrder } from "@/lib/orders";
import { STATUS_TONE } from "@/lib/order-labels";
import { cn, formatPrice } from "@/lib/utils";

const STEPS = ["pending", "confirmed", "packed", "dispatched", "delivered"] as const;
const STEP_LABEL: Record<(typeof STEPS)[number], string> = {
  pending: "Placed",
  confirmed: "Confirmed",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[status] ?? "bg-surface")}>{label}</span>;
}

/** Customer-facing order summary with progress and per-item tracking. */
export function OrderView({ order, paymentInstructions }: { order: PublicOrder; paymentInstructions?: { label: string; text: string } }) {
  const stopped = order.status === "cancelled" || order.status === "refunded";
  // "processing" sits between Confirmed and Packed on the 5-step bar.
  const RANK: Record<string, number> = { pending: 0, confirmed: 1, processing: 1, packed: 2, dispatched: 3, delivered: 4 };
  const reached = (s: (typeof STEPS)[number]) => Boolean(order.timeline[s]) || STEPS.indexOf(s) <= (RANK[order.status] ?? 0);

  return (
    <div className="space-y-6">
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">Order</p>
            <p className="font-display text-2xl font-extrabold">{order.number}</p>
            <p className="text-sm text-muted">Placed {new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</p>
          </div>
          <StatusPill status={order.status} label={order.statusLabel} />
        </div>

        {stopped ? (
          <p className="mt-5 rounded-md bg-surface p-3 text-sm">This order was {order.statusLabel.toLowerCase()}. Contact us if you have any questions.</p>
        ) : (
          <ol className="mt-6 grid grid-cols-5 gap-1" aria-label="Order progress">
            {STEPS.map((s) => (
              <li key={s} className="text-center">
                <span className={cn("block h-1.5 rounded-full", reached(s) ? "bg-brand" : "bg-line")} />
                <span className={cn("mt-2 block text-[11px] font-semibold sm:text-xs", reached(s) ? "text-ink" : "text-muted")}>{STEP_LABEL[s]}</span>
              </li>
            ))}
          </ol>
        )}
        {(order.courier || order.trackingNumber) && (
          <p className="mt-4 text-sm">
            <span className="text-muted">Courier:</span> <strong>{order.courier || "—"}</strong> · <span className="text-muted">Tracking:</span>{" "}
            <strong>{order.trackingNumber || "—"}</strong>
          </p>
        )}
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-line px-5 py-3 font-display font-bold">Items</h2>
        <ul className="divide-y divide-line">
          {order.items.map((i, idx) => (
            <li key={idx} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded border border-line bg-white p-1">
                {i.image && (
                  <img src={i.image} alt="" className="h-full w-full object-contain" />
                )}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">{i.title}</span>
                <span className="text-xs text-muted">
                  {[i.model, i.variantTitle, `Qty ${i.quantity}`].filter(Boolean).join(" · ")}
                  {i.trackingNumber && ` · Tracking ${i.courier ? `${i.courier} ` : ""}${i.trackingNumber}`}
                </span>
              </span>
              <StatusPill status={i.status} label={i.statusLabel} />
              <span className="w-24 text-right text-sm font-semibold">{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-line bg-surface/50 px-5 py-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <dt>Discount {order.couponCode && `(${order.couponCode})`}</dt>
              <dd>−{formatPrice(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-ink-soft">Delivery</dt>
            <dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd>
          </div>
          <div className="flex justify-between pt-1 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </div>

      {paymentInstructions && (
        <div className="card p-5 text-sm">
          <p className="font-semibold">
            Payment: {paymentInstructions.label} · <span className="capitalize">{order.paymentStatus}</span>
          </p>
          {paymentInstructions.text && <p className="mt-1 whitespace-pre-line text-ink-soft">{paymentInstructions.text}</p>}
        </div>
      )}
    </div>
  );
}
