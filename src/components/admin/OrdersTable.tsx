"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ORDER_STATUSES, type Order, type OrderStatus } from "@/types/catalog";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, STATUS_TONE } from "@/lib/order-labels";
import { Icon } from "@/components/ui/Icon";
import { cn, formatPrice } from "@/lib/utils";
import { PageHeader } from "./ui";
import { SHIPMENT_LABEL, SHIPMENT_TONE } from "./ShipmentPanel";

function fulfillment(o: Order) {
  const live = o.items.filter((i) => i.status !== "cancelled" && i.status !== "returned");
  const done = live.filter((i) => i.status === "delivered").length;
  const sent = live.filter((i) => i.status === "dispatched" || i.status === "delivered").length;
  return { live: live.length, done, sent };
}

export function OrdersTable({ orders, initialStatus, initialQuery }: { orders: Order[]; initialStatus?: string; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery ?? "");
  const [status, setStatus] = useState<OrderStatus | "">(ORDER_STATUSES.includes(initialStatus as OrderStatus) ? (initialStatus as OrderStatus) : "");
  const [payment, setPayment] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const counts = useMemo(() => Object.fromEntries(ORDER_STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length])), [orders]);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const fromTs = from ? Date.parse(from) : -Infinity;
    const toTs = to ? Date.parse(to) + 24 * 3600_000 : Infinity;
    return orders.filter((o) => {
      if (status && o.status !== status) return false;
      if (payment && o.paymentStatus !== payment) return false;
      const t = Date.parse(o.createdAt);
      if (t < fromTs || t >= toTs) return false;
      const hay = `${o.number} ${o.customer.name} ${o.customer.phone} ${o.customer.email} ${o.customer.city} ${o.trackingNumber} ${o.items.map((i) => `${i.model} ${i.title}`).join(" ")}`.toLowerCase();
      return terms.every((x) => hay.includes(x));
    });
  }, [orders, q, status, payment, from, to]);

  return (
    <div>
      <PageHeader title="Orders" description={`${orders.length} orders placed on the website. Click an order to update its status and track each item.`} />

      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
        {[["", "All", orders.length] as const, ...ORDER_STATUSES.map((s) => [s, ORDER_STATUS_LABEL[s], counts[s]] as const)].map(([key, label, n]) => (
          <button
            key={key || "all"}
            onClick={() => setStatus(key as OrderStatus | "")}
            className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition", status === key ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink")}
          >
            {label} <span className={cn("ml-0.5 text-xs", status === key ? "text-white/70" : "text-muted")}>{n}</span>
          </button>
        ))}
      </div>

      <div className="card mb-4 grid grid-cols-2 gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_150px_150px_150px]">
        <label className="col-span-2 flex items-center rounded-md border border-line px-3 focus-within:border-ink xl:col-span-1">
          <Icon name="search" size={17} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order ID, customer, phone, city, model…" className="h-10 min-w-0 flex-1 px-2 text-sm outline-none" aria-label="Search orders" />
        </label>
        <select value={payment} onChange={(e) => setPayment(e.target.value)} className="field-input col-span-2 xl:col-span-1" aria-label="Payment status">
          <option value="">Any payment</option>
          {Object.entries(PAYMENT_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field-input min-w-0" aria-label="From date" title="From" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field-input min-w-0" aria-label="To date" title="To" />
      </div>

      {filtered.length === 0 ? (
        <div className="card py-14 text-center text-sm text-muted">{orders.length ? "No orders match these filters." : "No orders yet. Orders placed at checkout appear here."}</div>
      ) : (
        <>
        {/* Phones & small tablets: stacked order cards */}
        <ul className="space-y-3 md:hidden">
          {filtered.map((o) => {
            const f = fulfillment(o);
            return (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="card block p-4 active:bg-surface">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{o.number}</p>
                      <p className="truncate text-xs text-muted">{new Date(o.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[o.status])}>{ORDER_STATUS_LABEL[o.status]}</span>
                  </div>
                  <p className="mt-2 truncate text-sm">
                    {o.customer.name} <span className="text-muted">· {o.customer.city}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-base font-bold">{formatPrice(o.total)}</span>
                    <span className={cn("rounded-full px-2 py-0.5 font-semibold", STATUS_TONE[o.paymentStatus])}>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</span>
                    <span className="text-muted">{f.live ? `${f.sent}/${f.live} sent · ${f.done} delivered` : "Cancelled"}</span>
                    {o.shipment && o.shipment.status !== "not_booked" && (
                      <span className={cn("rounded-full px-2 py-0.5 font-semibold", SHIPMENT_TONE[o.shipment.status])}>LCS · {SHIPMENT_LABEL[o.shipment.status]}</span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="card hidden overflow-x-auto md:block">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line bg-surface/60 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Fulfillment</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((o) => {
                const f = fulfillment(o);
                return (
                  <tr key={o.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:text-brand">
                        {o.number}
                      </Link>
                      <p className="text-xs text-muted">{((n) => `${n} item${n === 1 ? "" : "s"}`)(o.items.reduce((n, i) => n + i.quantity, 0))}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{new Date(o.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{o.customer.name}</p>
                      <p className="text-xs text-muted">
                        {o.customer.phone} · {o.customer.city}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatPrice(o.total)}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[o.paymentStatus])}>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</span>
                      <p className="mt-0.5 text-xs text-muted">{o.paymentMethod === "cod" ? "COD" : o.paymentMethod === "bank_transfer" ? "Bank transfer" : "Card"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                        <div className="h-full bg-emerald-500" style={{ width: `${f.live ? (f.sent / f.live) * 100 : 0}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-muted">{f.live ? `${f.sent}/${f.live} sent · ${f.done} delivered` : "Cancelled"}</p>
                      {o.shipment && o.shipment.status !== "not_booked" && (
                        <p className={cn("mt-1 inline-block rounded-full px-1.5 py-px text-[10px] font-semibold", SHIPMENT_TONE[o.shipment.status])} title={o.shipment.trackingNumber}>
                          LCS · {SHIPMENT_LABEL[o.shipment.status]}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[o.status])}>{ORDER_STATUS_LABEL[o.status]}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}
