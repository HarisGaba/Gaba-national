"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Summary } from "@/lib/analytics";
import { Icon } from "@/components/ui/Icon";
import { cn, formatPrice } from "@/lib/utils";
import { Delta, Donut, Funnel, LineChart, RankBars, shortDay } from "./Charts";
import { KpiRow, pct, ReportCard, SalesBreakdown, SalesOverTime, series } from "./reports";
import { api, useAdminUi } from "./ui";

const CHANNEL_LABEL: Record<string, string> = { direct: "Direct", search: "Search (Google, Bing…)", social: "Social (Facebook, Instagram, WhatsApp…)", ads: "Paid ads", email: "Email", referral: "Other websites", untracked: "Not linked to a visit" };
/** Fixed order and colour per channel, so a channel keeps its colour whatever the period. */
const CHANNEL_COLOR: [string, string, string][] = [
  ["direct", "Direct", "#ec2422"],
  ["search", "Search", "#2a78d6"],
  ["social", "Social", "#eda100"],
  ["ads", "Paid ads", "#1baf7a"],
  ["email", "Email", "#4a3aa7"],
  ["referral", "Other websites", "#e87ba4"],
  ["untracked", "Not linked to a visit", "#b9b9be"],
];
const rate = (d: { sessions: number; orders: number }) => (d.sessions ? d.orders / d.sessions : 0);
const aov = (d: { revenue: number; orders: number }) => (d.orders ? d.revenue / d.orders : 0);

export function AnalyticsDashboard({ initial }: { initial: Summary }) {
  const { toast } = useAdminUi();
  const [days, setDays] = useState(initial.days);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [table, setTable] = useState(false);

  useEffect(() => {
    if (days === data.days) return;
    let current = true;
    setLoading(true);
    api<Summary>("GET", `/api/admin/analytics?days=${days}`)
      .then((d) => current && setData(d))
      .catch((e: Error) => {
        if (!current) return;
        toast("error", e.message);
        setDays(data.days);
      })
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [days, data.days, toast]);

  const salesRows = CHANNEL_COLOR.flatMap(([key, label, color]) => {
    const value = data.salesByChannel.find((c) => c.key === key)?.value ?? 0;
    return value > 0 ? [{ key: label, value, color }] : [];
  });

  return (
    <div className="space-y-3">
      <div className="mb-4">
        <h1 className="text-xl font-bold tracking-tight">Analytics</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] font-medium">
          <label className="card relative flex h-8 items-center gap-2 !rounded-lg pl-2.5 pr-7">
            <Icon name="calendar" size={15} />
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range" className="absolute inset-0 w-full cursor-pointer opacity-0">
              {[7, 30, 90].map((d) => (
                <option key={d} value={d}>
                  Last {d} days
                </option>
              ))}
            </select>
            Last {days} days
            <Icon name="chevron-down" size={13} className="absolute right-2.5" />
          </label>
          <span className="card flex h-8 items-center !rounded-lg px-3 text-ink-soft">
            Compared to {shortDay(data.range.prevFrom)} – {shortDay(data.range.prevTo)}
          </span>
        </div>
      </div>

      <div className={cn("space-y-3 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
        <KpiRow data={data} />

        {data.abandonedCarts > 0 && (
          <Link href="/admin/carts" className="card flex items-center justify-between gap-3 border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>
              <strong>
                {data.abandonedCarts} abandoned cart{data.abandonedCarts === 1 ? "" : "s"}
              </strong>{" "}
              worth {formatPrice(data.abandonedValue)} in this period.
            </span>
            <span className="shrink-0 font-semibold">View & export →</span>
          </Link>
        )}

        <div className="grid gap-3 xl:grid-cols-3">
          <SalesOverTime data={data} className="xl:col-span-2" />
          <SalesBreakdown data={data} />
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <ReportCard title="Total sales by channel">
            <Donut rows={salesRows} total={formatPrice(data.revenue)} format={formatPrice} empty="No sales in this period" />
          </ReportCard>
          <ReportCard title="Average order value over time" value={formatPrice(data.aov)} delta={<Delta now={data.aov} prev={data.prev.aov} />}>
            <LineChart data={series(data.daily, aov)} prev={series(data.prevDaily, aov)} label="Average order value" format={formatPrice} />
          </ReportCard>
          <ReportCard title="Total sales by product">
            <RankBars rows={data.topProducts} format={formatPrice} empty="No sales in this period" />
          </ReportCard>
          <ReportCard title="Sessions over time" value={data.sessions.toLocaleString("en-PK")} delta={<Delta now={data.sessions} prev={data.prev.sessions} />}>
            <LineChart data={series(data.daily, (d) => d.sessions)} prev={series(data.prevDaily, (d) => d.sessions)} label="Sessions" />
          </ReportCard>
          <ReportCard title="Conversion rate over time" value={pct(data.conversionRate)} delta={<Delta now={data.conversionRate} prev={data.prev.conversionRate} />}>
            <LineChart data={series(data.daily, rate)} prev={series(data.prevDaily, rate)} label="Conversion rate" format={pct} tick={pct} />
          </ReportCard>
          <ReportCard title="Conversion rate breakdown" value={pct(data.conversionRate)} delta={<Delta now={data.conversionRate} prev={data.prev.conversionRate} />}>
            <Funnel
              steps={[
                { label: "Sessions", value: data.sessions },
                { label: "Added to cart", value: data.cartSessions },
                { label: "Reached checkout", value: data.checkoutSessions },
                { label: "Orders", value: data.orders },
              ]}
            />
          </ReportCard>
          <ReportCard title="Customers and delivery">
            <dl className="space-y-1.5 text-[13px]">
              {[
                { label: "Returning customer rate", value: pct(data.returningRate), now: data.returningRate, prev: data.prev.returningRate },
                { label: "Orders dispatched or delivered", value: data.fulfilled.toLocaleString("en-PK"), now: data.fulfilled, prev: data.prev.fulfilled },
                { label: "Visitors", value: data.visitors.toLocaleString("en-PK"), now: data.visitors, prev: data.prev.visitors },
                { label: "Page views", value: data.pageviews.toLocaleString("en-PK"), now: data.pageviews, prev: data.prev.pageviews },
                { label: "Add-to-cart rate", value: pct(data.addToCartRate), now: data.addToCartRate, prev: data.prev.addToCartRate },
              ].map((r) => (
                <div key={r.label} className="grid grid-cols-[1fr_auto_3.25rem] items-center gap-2 rounded-lg bg-surface px-3 py-2.5">
                  <dt>{r.label}</dt>
                  <dd className="tabular-nums">{r.value}</dd>
                  <dd className="text-right">
                    <Delta now={r.now} prev={r.prev} />
                  </dd>
                </div>
              ))}
            </dl>
          </ReportCard>
          <ReportCard title="Sessions by channel">
            <RankBars rows={data.byChannel.map((r) => ({ key: CHANNEL_LABEL[r.key] ?? r.key, value: r.count }))} />
          </ReportCard>
          <ReportCard title="Sessions by source / medium">
            <RankBars rows={data.bySource.map((r) => ({ key: r.key, value: r.count }))} empty="No referrers or UTM tags yet" />
          </ReportCard>
          <ReportCard title="Campaigns (utm_campaign)">
            <RankBars rows={data.byCampaign.map((r) => ({ key: r.key, value: r.count }))} empty="Add ?utm_campaign=… to your ad links to see them here" />
          </ReportCard>
          <ReportCard title="Orders by city">
            <RankBars rows={data.byCity.filter((c) => c.orders).map((c) => ({ key: c.key, value: c.orders, note: formatPrice(c.revenue) }))} empty="No orders in this period" />
          </ReportCard>
          <ReportCard title="Sessions by city">
            <RankBars rows={data.byCity.filter((c) => c.sessions).map((c) => ({ key: c.key, value: c.sessions }))} />
          </ReportCard>
          <ReportCard title="Sessions by landing page" className="md:col-span-2 xl:col-span-3">
            <RankBars rows={data.byLanding.map((r) => ({ key: r.key, value: r.count }))} />
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Devices: {data.byDevice.map((d) => `${d.key} ${d.count}`).join(" · ") || "n/a"}</p>
          </ReportCard>
        </div>
      </div>

      <div>
        <button onClick={() => setTable((t) => !t)} aria-expanded={table} className="py-1 text-[13px] font-semibold text-ink-soft hover:text-ink">
          {table ? "Hide" : "Show"} daily figures as a table
        </button>
        {table && (
          <div className="card mt-2 max-h-96 overflow-auto">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Day</th>
                  <th className="px-4 py-2 text-right font-medium">Sessions</th>
                  <th className="px-4 py-2 text-right font-medium">Orders</th>
                  <th className="px-4 py-2 text-right font-medium">Total sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...data.prevDaily, ...data.daily].reverse().map((d) => (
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
    </div>
  );
}
