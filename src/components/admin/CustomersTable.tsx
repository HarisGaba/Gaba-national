"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatPrice } from "@/lib/utils";
import { PageHeader } from "./ui";

interface Customer {
  key: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  orders: number;
  totalSpent: number;
  firstOrder: string;
  lastOrder: string;
  lastOrderNumber: string;
}

/** CSV download endpoint (an API route, so a plain download link rather than <Link>). */
const exportUrl = (format: "full" | "facebook") => `/api/admin/customers/export?format=${format}`;

export function CustomersTable({ customers }: { customers: Customer[] }) {
  const [q, setQ] = useState("");
  const [repeat, setRepeat] = useState(false);
  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return customers.filter((c) => (!repeat || c.orders > 1) && terms.every((t) => `${c.name} ${c.phone} ${c.email} ${c.city}`.toLowerCase().includes(t)));
  }, [customers, q, repeat]);
  const total = customers.reduce((n, c) => n + c.totalSpent, 0);

  return (
    <div>
      <PageHeader
        title="Customers"
        description={`${customers.length} customers from website orders · ${formatPrice(total)} lifetime sales · ${customers.filter((c) => c.orders > 1).length} repeat buyers`}
        actions={
          <>
            <a href={exportUrl("full")} download className="btn-outline">
              <Icon name="upload" size={16} /> CSV
            </a>
            <a href={exportUrl("facebook")} download className="btn-outline">
              Facebook audience CSV
            </a>
          </>
        }
      />
      <div className="card mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center rounded-md border border-line px-3 focus-within:border-ink">
          <Icon name="search" size={17} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, email or city" className="h-10 min-w-0 flex-1 px-2 text-sm outline-none" aria-label="Search customers" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" /> Repeat buyers only
        </label>
      </div>
      {shown.length === 0 ? (
        <div className="card py-14 text-center text-sm text-muted">{customers.length ? "No customers match." : "Customers appear here after their first order."}</div>
      ) : (
        <ul className="card divide-y divide-line">
          {shown.map((c) => (
            <li key={c.key} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="truncate text-xs text-muted">
                  <a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`} className="text-brand hover:underline">
                    {c.phone}
                  </a>
                  {c.email && ` · ${c.email}`}
                </p>
              </div>
              <p className="text-sm text-ink-soft">{c.city}</p>
              <div className="text-sm sm:text-right">
                <p className="font-semibold tabular-nums">
                  {formatPrice(c.totalSpent)} <span className="font-normal text-muted">· {c.orders} order{c.orders === 1 ? "" : "s"}</span>
                </p>
                <Link href={`/admin/orders?status=&q=${encodeURIComponent(c.phone)}`} className="text-xs text-muted hover:text-ink">
                  Last: {c.lastOrderNumber} · {new Date(c.lastOrder).toLocaleDateString("en-PK")}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
