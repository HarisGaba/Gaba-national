"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn, formatPrice } from "@/lib/utils";
import { api, PageHeader, useAdminUi } from "./ui";

type Status = "active" | "abandoned" | "recovered" | "converted";
interface Lead {
  cartId: string;
  status: Status;
  firstSeen: number;
  lastActivity: number;
  items: { productId: string; title: string; model: string | null; quantity: number; price: number }[];
  value: number;
  contact: { name?: string; phone?: string; email?: string; city?: string };
  city?: string;
  channel?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  orderNumber?: string;
  flagNote?: string;
}

const LABEL: Record<Status, string> = { active: "Active cart", abandoned: "Abandoned", recovered: "Recovered", converted: "Ordered" };
const TONE: Record<Status, string> = {
  active: "bg-sky-50 text-sky-800",
  abandoned: "bg-amber-50 text-amber-800",
  recovered: "bg-emerald-50 text-emerald-800",
  converted: "bg-zinc-100 text-zinc-600",
};

export function CartsTable({ initial, abandonAfter }: { initial: Lead[]; abandonAfter: number }) {
  const { toast } = useAdminUi();
  const [days, setDays] = useState(30);
  const [leads, setLeads] = useState(initial);
  const [status, setStatus] = useState<Status | "all">("abandoned");
  const [q, setQ] = useState("");
  const [contactOnly, setContactOnly] = useState(false);

  useEffect(() => {
    if (days === 30 && leads === initial) return;
    api<Lead[]>("GET", `/api/admin/carts?days=${days}`).then(setLeads);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: leads.length };
    for (const l of leads) c[l.status] = (c[l.status] ?? 0) + 1;
    return c;
  }, [leads]);

  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return leads.filter((l) => {
      if (status !== "all" && l.status !== status) return false;
      if (contactOnly && !l.contact.phone && !l.contact.email) return false;
      const hay = `${l.contact.name ?? ""} ${l.contact.phone ?? ""} ${l.contact.email ?? ""} ${l.city ?? ""} ${l.source ?? ""} ${l.campaign ?? ""} ${l.items.map((i) => `${i.model} ${i.title}`).join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [leads, status, q, contactOnly]);

  async function mark(l: Lead, next: "recovered" | "auto") {
    try {
      await api("PUT", `/api/admin/carts/${l.cartId}`, { status: next });
      setLeads((list) => list.map((x) => (x.cartId === l.cartId ? { ...x, status: next === "recovered" ? "recovered" : Date.now() - x.lastActivity > abandonAfter * 60_000 ? "abandoned" : "active" } : x)));
      toast("success", next === "recovered" ? "Marked recovered" : "Back to automatic status");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  const exportHref = (format: "facebook" | "full") => `/api/admin/carts/export?format=${format}&status=${status}&days=${days}`;
  const when = (t: number) => new Date(t).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div>
      <PageHeader
        title="Abandoned carts"
        description={`Visitors who added to cart but didn't order within ${abandonAfter} minutes. Call them, or export the list for a Facebook Custom Audience.`}
        actions={
          <>
            <a href={exportHref("facebook")} download className="btn-brand">
              <Icon name="upload" size={16} /> Facebook audience CSV
            </a>
            <a href={exportHref("full")} download className="btn-outline">
              Full CSV
            </a>
          </>
        }
      />

      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
        {(["abandoned", "active", "recovered", "converted", "all"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold", status === s ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink")}
          >
            {s === "all" ? "All" : LABEL[s]} <span className={cn("text-xs", status === s ? "text-white/70" : "text-muted")}>{counts[s] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <label className="flex items-center rounded-md border border-line px-3 focus-within:border-ink">
          <Icon name="search" size={17} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, city, model, campaign…" className="h-10 min-w-0 flex-1 px-2 text-sm outline-none" aria-label="Search carts" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={contactOnly} onChange={(e) => setContactOnly(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" /> With phone/email only
        </label>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="field-input w-auto" aria-label="Period">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <div className="card py-14 text-center text-sm text-muted">No carts here yet. They appear when visitors add products to their cart.</div>
      ) : (
        <ul className="space-y-3">
          {shown.map((l) => (
            <li key={l.cartId} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", TONE[l.status])}>{LABEL[l.status]}</span>
                    <span className="text-lg font-bold">{formatPrice(l.value)}</span>
                    {l.orderNumber && <span className="text-xs text-muted">Order {l.orderNumber}</span>}
                  </div>
                  <p className="mt-1 text-sm">
                    {l.contact.name || <span className="text-muted">Anonymous visitor</span>}
                    {l.contact.phone && (
                      <a href={`tel:${l.contact.phone.replace(/[^0-9+]/g, "")}`} className="ml-2 font-semibold text-brand hover:underline">
                        {l.contact.phone}
                      </a>
                    )}
                    {l.contact.phone && (
                      <a href={`https://wa.me/${l.contact.phone.replace(/[^0-9]/g, "").replace(/^0/, "92")}`} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs font-semibold text-emerald-700 hover:underline">
                        WhatsApp
                      </a>
                    )}
                    {l.contact.email && <span className="ml-2 text-ink-soft">{l.contact.email}</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {[l.city, l.channel, l.source && `${l.source}${l.medium ? ` / ${l.medium}` : ""}`, l.campaign && `campaign ${l.campaign}`].filter(Boolean).join(" · ") || "Source unknown"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
                  <span>Last activity {when(l.lastActivity)}</span>
                  {l.status === "abandoned" && (
                    <button onClick={() => mark(l, "recovered")} className="btn-outline mt-1 px-3 py-1.5 text-xs">
                      Mark recovered
                    </button>
                  )}
                  {l.status === "recovered" && !l.orderNumber && (
                    <button onClick={() => mark(l, "auto")} className="btn px-2 py-1 text-xs text-muted hover:text-ink">
                      Undo
                    </button>
                  )}
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {l.items.map((i) => (
                  <li key={i.productId + i.model} className="rounded-md bg-surface px-2 py-1 text-xs">
                    {i.quantity}× <strong>{i.model || i.title}</strong> · {formatPrice(i.price)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Facebook CSV columns follow Meta&apos;s customer-list format (email, phone in 92… format, first/last name, city, country, value). Upload it in Ads Manager → Audiences → Custom Audience → Customer list. Only
        carts with a phone or email are included. Change the abandon time in <Link href="/admin/settings" className="underline">Site & Checkout</Link>.
      </p>
    </div>
  );
}
