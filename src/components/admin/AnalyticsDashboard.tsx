"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { DailyBars, RankBars } from "./Charts";
import { api, PageHeader } from "./ui";

interface Summary {
  days: number;
  sessions: number;
  visitors: number;
  pageviews: number;
  cartSessions: number;
  orders: number;
  revenue: number;
  conversionRate: number;
  addToCartRate: number;
  aov: number;
  abandonedCarts: number;
  abandonedValue: number;
  byChannel: { key: string; count: number }[];
  bySource: { key: string; count: number }[];
  byCampaign: { key: string; count: number }[];
  byCity: { key: string; sessions: number; orders: number; revenue: number }[];
  byLanding: { key: string; count: number }[];
  byDevice: { key: string; count: number }[];
  daily: { day: string; sessions: number; orders: number; revenue: number }[];
}

const CHANNEL_LABEL: Record<string, string> = { direct: "Direct", search: "Search (Google, Bing…)", social: "Social (Facebook, Instagram, WhatsApp…)", ads: "Paid ads", email: "Email", referral: "Other websites" };
const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;

export function AnalyticsDashboard({ initial }: { initial: Summary }) {
  const [days, setDays] = useState(initial.days);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [table, setTable] = useState(false);

  useEffect(() => {
    if (days === data.days) return;
    setLoading(true);
    api<Summary>("GET", `/api/admin/analytics?days=${days}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [days, data.days]);

  const tiles = [
    { label: "Sessions", value: data.sessions.toLocaleString("en-PK"), sub: `${data.visitors.toLocaleString("en-PK")} visitors · ${data.pageviews.toLocaleString("en-PK")} page views` },
    { label: "Add-to-cart rate", value: pct(data.addToCartRate), sub: `${data.cartSessions.toLocaleString("en-PK")} sessions added to cart` },
    { label: "Conversion rate", value: pct(data.conversionRate), sub: `${data.orders} orders from ${data.sessions} sessions` },
    { label: "Revenue", value: formatPrice(data.revenue), sub: `Avg. order ${formatPrice(data.aov)}` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="First-party visit and sales data from this website (no cookies shared with third parties)."
        actions={
          <div className="flex rounded-md border border-line bg-white p-0.5" role="tablist" aria-label="Date range">
            {[7, 30, 90].map((d) => (
              <button key={d} role="tab" aria-selected={days === d} onClick={() => setDays(d)} className={cn("rounded px-3 py-1.5 text-sm font-semibold", days === d ? "bg-ink text-white" : "text-ink-soft hover:text-ink")}>
                {d} days
              </button>
            ))}
          </div>
        }
      />

      <ul className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4", loading && "opacity-60")}>
        {tiles.map((t) => (
          <li key={t.label} className="card p-5">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{t.value}</p>
            <p className="mt-1 text-xs text-muted">{t.sub}</p>
          </li>
        ))}
      </ul>

      {data.abandonedCarts > 0 && (
        <Link href="/admin/carts" className="card flex items-center justify-between gap-3 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 hover:border-amber-400">
          <span>
            <strong>{data.abandonedCarts} abandoned carts</strong> worth {formatPrice(data.abandonedValue)} in this period.
          </span>
          <span className="font-semibold">View & export →</span>
        </Link>
      )}

      <div className={cn("grid gap-6 lg:grid-cols-2", loading && "opacity-60")}>
        <section className="card p-5">
          <h2 className="font-bold">Sessions per day</h2>
          <div className="mt-3">
            <DailyBars data={data.daily.map((d) => ({ day: d.day, value: d.sessions }))} label="Sessions" />
          </div>
        </section>
        <section className="card p-5">
          <h2 className="font-bold">Orders per day</h2>
          <div className="mt-3">
            <DailyBars data={data.daily.map((d) => ({ day: d.day, value: d.orders }))} label="Orders" />
          </div>
        </section>
      </div>
      <div>
        <button onClick={() => setTable((t) => !t)} className="text-sm font-semibold text-ink-soft hover:text-ink">
          {table ? "Hide" : "Show"} daily figures as a table
        </button>
        {table && (
          <div className="card mt-3 max-h-80 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-2">Day</th>
                  <th className="px-4 py-2 text-right">Sessions</th>
                  <th className="px-4 py-2 text-right">Orders</th>
                  <th className="px-4 py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.day}>
                    <td className="px-4 py-1.5">{d.day}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums">{d.sessions}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums">{d.orders}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums">{formatPrice(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={cn("grid gap-6 md:grid-cols-2 xl:grid-cols-3", loading && "opacity-60")}>
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Traffic channel</h2>
          <RankBars rows={data.byChannel.map((r) => ({ key: CHANNEL_LABEL[r.key] ?? r.key, value: r.count }))} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Source / medium (UTM & referrer)</h2>
          <RankBars rows={data.bySource.map((r) => ({ key: r.key, value: r.count }))} empty="No referrers or UTM tags yet" />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Campaigns (utm_campaign)</h2>
          <RankBars rows={data.byCampaign.map((r) => ({ key: r.key, value: r.count }))} empty="Add ?utm_campaign=… to your ad links to see them here" />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Cities: orders</h2>
          <RankBars rows={data.byCity.filter((c) => c.orders).map((c) => ({ key: c.key, value: c.orders, note: formatPrice(c.revenue) }))} empty="No orders in this period" />
        </section>
        <section className="card p-5">
          <h2 className="mb-1 font-bold">Cities: visits</h2>
          <p className="mb-4 text-xs text-muted">Needs Cloudflare (or a host that adds city headers); otherwise shows Unknown.</p>
          <RankBars rows={data.byCity.filter((c) => c.sessions).map((c) => ({ key: c.key, value: c.sessions }))} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-bold">Landing pages</h2>
          <RankBars rows={data.byLanding.map((r) => ({ key: r.key, value: r.count }))} />
          <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Devices: {data.byDevice.map((d) => `${d.key} ${d.count}`).join(" · ") || "n/a"}</p>
        </section>
      </div>
    </div>
  );
}
