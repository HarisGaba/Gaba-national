"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ITEM_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, type ItemStatus, type Order } from "@/types/catalog";
import { ITEM_STATUS_LABEL, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, STATUS_TONE } from "@/lib/order-labels";
import { Icon } from "@/components/ui/Icon";
import { cn, formatPrice } from "@/lib/utils";
import { api, Panel, useAdminUi } from "./ui";
import { ShipmentPanel, type CourierInfo } from "./ShipmentPanel";

type ItemEdit = { status: ItemStatus; courier: string; trackingNumber: string };

export function OrderDetail({ initial, paymentLabel, canDelete, courierInfo }: { initial: Order; paymentLabel: string; canDelete: boolean; courierInfo: CourierInfo }) {
  const router = useRouter();
  const { toast, confirm } = useAdminUi();
  const [order, setOrder] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [paymentStatus, setPaymentStatus] = useState(initial.paymentStatus);
  const [courier, setCourier] = useState(initial.courier);
  const [tracking, setTracking] = useState(initial.trackingNumber);
  const [adminNotes, setAdminNotes] = useState(initial.adminNotes);
  const [note, setNote] = useState("");
  const [applyToItems, setApplyToItems] = useState(false);
  const [items, setItems] = useState<Record<string, ItemEdit>>(() => Object.fromEntries(initial.items.map((i) => [i.id, { status: i.status, courier: i.courier, trackingNumber: i.trackingNumber }])));
  const [saving, setSaving] = useState(false);

  const reset = (o: Order) => {
    setOrder(o);
    setStatus(o.status);
    setPaymentStatus(o.paymentStatus);
    setCourier(o.courier);
    setTracking(o.trackingNumber);
    setAdminNotes(o.adminNotes);
    setNote("");
    setApplyToItems(false);
    setItems(Object.fromEntries(o.items.map((i) => [i.id, { status: i.status, courier: i.courier, trackingNumber: i.trackingNumber }])));
  };

  const itemChanges = useMemo(
    () =>
      order.items
        .filter((i) => {
          const e = items[i.id];
          return e.status !== i.status || e.courier !== i.courier || e.trackingNumber !== i.trackingNumber;
        })
        .map((i) => ({ id: i.id, ...items[i.id] })),
    [order.items, items],
  );
  const dirty =
    status !== order.status ||
    paymentStatus !== order.paymentStatus ||
    courier !== order.courier ||
    tracking !== order.trackingNumber ||
    adminNotes !== order.adminNotes ||
    note.trim() !== "" ||
    applyToItems ||
    itemChanges.length > 0;

  async function save() {
    if ((status === "cancelled" || status === "refunded") && order.status !== status) {
      const ok = await confirm({
        title: `Mark order ${ORDER_STATUS_LABEL[status].toLowerCase()}?`,
        message: "Stock for tracked products will be returned to inventory. This is recorded in the order history.",
        confirmLabel: `Mark ${ORDER_STATUS_LABEL[status]}`,
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const saved = await api<Order>("PUT", `/api/admin/orders/${order.id}`, {
        status,
        paymentStatus,
        courier,
        trackingNumber: tracking,
        adminNotes,
        note,
        applyToItems,
        items: itemChanges,
      });
      reset(saved);
      toast("success", "Order updated");
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!(await confirm({ title: "Delete this order permanently?", message: `${order.number} and its history will be removed. Prefer marking it Cancelled to keep records.` }))) return;
    try {
      await api("DELETE", `/api/admin/orders/${order.id}`);
      toast("success", "Order deleted");
      router.replace("/admin/orders");
      router.refresh();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  const setItem = (id: string, patch: Partial<ItemEdit>) => setItems((m) => ({ ...m, [id]: { ...m[id], ...patch } }));

  return (
    <div className="space-y-6 print:space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink print:hidden">
            <Icon name="chevron-left" size={15} /> Orders
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
            {order.number}
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[order.status])}>{ORDER_STATUS_LABEL[order.status]}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[order.paymentStatus])}>{PAYMENT_STATUS_LABEL[order.paymentStatus]}</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            Placed {new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })} · {paymentLabel}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={() => window.print()} className="btn-outline">
            Print
          </button>
          {canDelete && (
            <button onClick={remove} className="btn-outline text-red-600 hover:border-red-600">
              <Icon name="trash" size={16} />
            </button>
          )}
          <button onClick={save} disabled={!dirty || saving} className="btn-brand min-w-32">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel title="Items & per-item tracking" description="Set each item's own status and tracking number, e.g. for split shipments.">
            <ul className="-mx-5 divide-y divide-line border-y border-line sm:-mx-6">
              {order.items.map((i) => {
                const e = items[i.id];
                return (
                  <li key={i.id} className="space-y-3 px-5 py-4 sm:px-6" data-item-id={i.id}>
                    <div className="flex gap-3">
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded border border-line bg-white p-1">
                        {i.image ? (
                          <img src={i.image} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <Icon name="box" size={18} className="text-muted" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <a href={`/products/${i.handle}`} target="_blank" className="text-sm font-semibold hover:text-brand">
                          {i.title}
                        </a>
                        <p className="text-xs text-muted">{[i.model, i.variantTitle].filter(Boolean).join(" · ")}</p>
                        <p className="mt-0.5 text-sm">
                          {formatPrice(i.unitPrice)} × {i.quantity} = <strong>{formatPrice(i.lineTotal)}</strong>
                        </p>
                      </div>
                      <span className={cn("h-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[i.status])}>{ITEM_STATUS_LABEL[i.status]}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3 print:hidden">
                      <select value={e.status} onChange={(ev) => setItem(i.id, { status: ev.target.value as ItemStatus })} className="field-input" aria-label={`Status for ${i.title}`}>
                        {ITEM_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {ITEM_STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                      <input value={e.courier} onChange={(ev) => setItem(i.id, { courier: ev.target.value })} placeholder="Courier (e.g. TCS)" className="field-input" aria-label={`Courier for ${i.title}`} />
                      <input value={e.trackingNumber} onChange={(ev) => setItem(i.id, { trackingNumber: ev.target.value })} placeholder="Tracking number" className="field-input" aria-label={`Tracking for ${i.title}`} />
                    </div>
                    <p className="text-[11px] text-muted">Updated {new Date(i.updatedAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</p>
                  </li>
                );
              })}
            </ul>
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Subtotal</dt>
                <dd>{formatPrice(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount ({order.couponCode})</dt>
                  <dd>−{formatPrice(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-soft">Delivery</dt>
                <dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="History">
            <ol className="space-y-3">
              {[...order.history].reverse().map((h, idx) => (
                <li key={idx} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  <span>
                    <span className="block">{h.message}</span>
                    <span className="text-xs text-muted">
                      {new Date(h.at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })} · {h.by}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="order-first space-y-6 lg:order-none">
          <Panel title="Order status">
            <label className="block">
              <span className="field-label">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as Order["status"])} className="field-input" aria-label="Order status">
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={applyToItems} onChange={(e) => setApplyToItems(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
              Set every item to match (e.g. all Dispatched)
            </label>
            <label className="block">
              <span className="field-label">Payment</span>
              <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as Order["paymentStatus"])} className="field-input" aria-label="Payment status">
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PAYMENT_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="field-label">Courier</span>
                <input value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="TCS, Leopards…" className="field-input" />
              </label>
              <label>
                <span className="field-label">Tracking #</span>
                <input value={tracking} onChange={(e) => setTracking(e.target.value)} className="field-input" />
              </label>
            </div>
            <label className="block">
              <span className="field-label">Add a note to history</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer confirmed on call" className="field-input" />
            </label>
            <button onClick={save} disabled={!dirty || saving} className="btn-brand w-full print:hidden">
              {saving ? "Saving…" : "Save changes"}
            </button>
            {Object.keys(order.timeline).length > 0 && (
              <ul className="space-y-1 border-t border-line pt-3 text-xs text-muted">
                {ORDER_STATUSES.filter((s) => order.timeline[s]).map((s) => (
                  <li key={s} className="flex justify-between">
                    <span>{ORDER_STATUS_LABEL[s]}</span>
                    <span>{new Date(order.timeline[s]!).toLocaleString("en-PK", { dateStyle: "short", timeStyle: "short" })}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <ShipmentPanel order={order} courier={courierInfo} onUpdated={reset} />

          <Panel title="Customer">
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{order.customer.name}</p>
              <p>
                <a href={`tel:${order.customer.phone.replace(/[^0-9+]/g, "")}`} className="text-brand hover:underline">
                  {order.customer.phone}
                </a>
              </p>
              {order.customer.email && (
                <p>
                  <a href={`mailto:${order.customer.email}`} className="hover:underline">
                    {order.customer.email}
                  </a>
                </p>
              )}
              <p className="whitespace-pre-line pt-2 text-ink-soft">{order.customer.address}</p>
              <p className="text-ink-soft">{order.customer.city}</p>
              {order.customer.notes && <p className="mt-2 rounded bg-surface p-2 text-xs">Customer note: {order.customer.notes}</p>}
            </div>
          </Panel>

          <Panel title="Internal notes" description="Only visible to admins.">
            <textarea value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} rows={4} className="field-input" aria-label="Internal notes" />
          </Panel>
        </div>
      </div>
    </div>
  );
}
