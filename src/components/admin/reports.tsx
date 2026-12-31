"use client";

import type { DayPoint, Summary } from "@/lib/analytics";
import { cn, formatPrice } from "@/lib/utils";
import { Delta, LineChart, Sparkline } from "./Charts";

/* Report cards shared by Home and Analytics. */

export const pct = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.1 ? 1 : 0)}%`;
export const series = (days: DayPoint[], f: (d: DayPoint) => number) => days.map((d) => ({ day: d.day, value: f(d) }));

export function ReportCard({ title, value, delta, children, className }: { title: string; value?: string; delta?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card flex min-w-0 flex-col p-4", className)}>
      <h2 className="text-[13px] font-semibold">{title}</h2>
      {value !== undefined && (
        <p className="mt-0.5 flex items-baseline gap-2">
          <span className="text-xl font-bold tracking-tight">{value}</span> {delta}
        </p>
      )}
      <div className="mt-3 flex-1">{children}</div>
    </section>
  );
}

export function KpiRow({ data }: { data: Summary }) {
  const tiles = [
    { label: "Total sales", value: formatPrice(data.revenue), now: data.revenue, prev: data.prev.revenue, spark: data.daily.map((d) => d.revenue) },
    { label: "Orders", value: data.orders.toLocaleString("en-PK"), now: data.orders, prev: data.prev.orders, spark: data.daily.map((d) => d.orders) },
    { label: "Sessions", value: data.sessions.toLocaleString("en-PK"), now: data.sessions, prev: data.prev.sessions, spark: data.daily.map((d) => d.sessions) },
    { label: "Conversion rate", value: pct(data.conversionRate), now: data.conversionRate, prev: data.prev.conversionRate, spark: data.daily.map((d) => (d.sessions ? d.orders / d.sessions : 0)) },
  ];
  return (
    <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
      {tiles.map((t) => (
        <li key={t.label} className="card flex items-start justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink-soft">{t.label}</p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
              <span className="text-lg font-bold tracking-tight">{t.value}</span> <Delta now={t.now} prev={t.prev} />
            </p>
          </div>
          <span className="self-end">
            <Sparkline values={t.spark} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SalesOverTime({ data, className }: { data: Summary; className?: string }) {
  return (
    <ReportCard title="Total sales over time" value={formatPrice(data.revenue)} delta={<Delta now={data.revenue} prev={data.prev.revenue} />} className={className}>
      <LineChart data={series(data.daily, (d) => d.revenue)} prev={series(data.prevDaily, (d) => d.revenue)} label="Total sales" format={formatPrice} height={270} />
    </ReportCard>
  );
}

export function SalesBreakdown({ data }: { data: Summary }) {
  const minus = (v: number) => (v ? `-${formatPrice(v)}` : formatPrice(0));
  const rows = [
    { label: "Gross sales", value: formatPrice(data.gross), now: data.gross, prev: data.prev.gross },
    { label: "Discounts", value: minus(data.discounts), now: data.discounts, prev: data.prev.discounts, down: true },
    { label: "Refunds", value: minus(data.refunds), now: data.refunds, prev: data.prev.refunds, down: true },
    { label: "Net sales", value: formatPrice(data.net), now: data.net, prev: data.prev.net },
    { label: "Delivery charges", value: formatPrice(data.shipping), now: data.shipping, prev: data.prev.shipping },
    { label: "Total sales", value: formatPrice(data.revenue), now: data.revenue, prev: data.prev.revenue, strong: true },
  ];
  return (
    <ReportCard title="Total sales breakdown">
      <dl className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className={cn("grid grid-cols-[1fr_auto_3.25rem] items-center gap-2 rounded-lg px-3 py-2.5 text-[13px]", r.strong ? "bg-brand/[0.07] font-semibold" : "bg-surface")}>
            <dt>{r.label}</dt>
            <dd className="tabular-nums">{r.value}</dd>
            <dd className="text-right">
              <Delta now={r.now} prev={r.prev} downIsGood={r.down} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">Cancelled orders aren’t counted.</p>
    </ReportCard>
  );
}
