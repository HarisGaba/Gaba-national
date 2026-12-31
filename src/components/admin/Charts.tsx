"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * Chart pieces for the admin. This period is always brand red; the period before it is
 * always neutral grey and dotted, so the two never rely on colour alone. Every chart has
 * a hover/keyboard readout, and the Analytics page repeats the daily figures as a table.
 */
const SERIES = "var(--color-brand)";
const PREV = "#a3a3a9";
const GRID = "#ececee";
const AXIS = "#c9c9cd";
const INK_2 = "#616166";

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p;
}
const compact = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : v.toLocaleString("en-PK"));
export const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

type Pt = [number, number];
/** Monotone cubic path: smooth, but never overshoots the data (so it can't dip below zero). */
function smooth(p: Pt[]): string {
  if (!p.length) return "";
  const n = p.length;
  const slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0] || 1));
  const m = p.map((_, i) => {
    if (i === 0) return slope[0] ?? 0;
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    d += ` C${p[i][0] + h},${p[i][1] + m[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - m[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`;
  }
  return d;
}

/** Change against the previous period. Shows a dash when there is nothing to compare with. */
export function Delta({ now, prev, downIsGood = false }: { now: number; prev: number; downIsGood?: boolean }) {
  if (!prev) return <span className="text-xs text-muted" title="No data in the previous period">—</span>;
  const change = (now - prev) / Math.abs(prev);
  const pct = Math.round(change * 100);
  if (pct === 0) return <span className="text-xs text-muted">0%</span>;
  const good = change > 0 !== downIsGood;
  return (
    <span className={cn("whitespace-nowrap text-xs font-medium", good ? "text-emerald-700" : "text-ink-soft")} title="Compared with the previous period">
      <span aria-hidden="true">{change > 0 ? "↗" : "↘"}</span>
      <span className="sr-only">{change > 0 ? "up" : "down"}</span> {Math.abs(pct).toLocaleString("en-PK")}%
    </span>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  const W = 72;
  const H = 26;
  const max = Math.max(...values, 0);
  const pts = values.map((v, i): Pt => [2 + (i / Math.max(1, values.length - 1)) * (W - 4), max ? H - 3 - (v / max) * (H - 6) : H - 3]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="shrink-0" aria-hidden="true">
      {max > 0 && <path d={`${smooth(pts)} V${H} H2 Z`} fill={SERIES} opacity={0.1} />}
      <path d={smooth(pts)} fill="none" stroke={max > 0 ? SERIES : AXIS} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface LinePoint {
  day: string;
  value: number;
}

/** This period (red) against the previous one (grey, dotted), with a crosshair readout. */
export function LineChart({
  data,
  prev,
  label,
  format = (v) => v.toLocaleString("en-PK"),
  tick = compact,
  height = 200,
}: {
  data: LinePoint[];
  prev?: LinePoint[];
  label: string;
  format?: (v: number) => string;
  tick?: (v: number) => string;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the container's real pixel width so axis text stays readable on phones.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { l: 40, r: 10, t: 10, b: 24 };
  const iw = W - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value), ...(prev ?? []).map((d) => d.value)));
  const x = (i: number) => pad.l + (data.length > 1 ? (i / (data.length - 1)) * iw : iw / 2);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const pts = data.map((d, i): Pt => [x(i), y(d.value)]);
  const prevPts = (prev ?? []).map((d, i): Pt => [x(i), y(d.value)]);
  const empty = ![...data, ...(prev ?? [])].some((d) => d.value > 0);
  const ticks = empty ? [0] : max === 1 ? [0, 1] : [0, max / 2, max];
  const labels = Math.min(data.length, Math.max(2, Math.floor(iw / 78)));
  const shown = new Set(Array.from({ length: labels }, (_, k) => Math.round((k * (data.length - 1)) / Math.max(1, labels - 1))));
  const tip = hover === null ? null : Math.min(hover, data.length - 1);

  return (
    <div>
      <div ref={box} className="relative">
        <svg
          viewBox={`0 0 ${W} ${height}`}
          width={W}
          height={height}
          className="block max-w-full touch-pan-y rounded"
          role="img"
          tabIndex={0}
          aria-label={`${label} per day. Use the left and right arrow keys to read each day.`}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            setHover(Math.max(0, Math.min(data.length - 1, Math.round(((px - pad.l) / iw) * (data.length - 1)))));
          }}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover((h) => h ?? data.length - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!step) return;
            e.preventDefault();
            setHover((h) => Math.max(0, Math.min(data.length - 1, (h ?? data.length - 1) + step)));
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK_2}>
                {tick(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            shown.has(i) ? (
              <text key={d.day} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} fontSize="11" fill={INK_2}>
                {shortDay(d.day)}
              </text>
            ) : null,
          )}
          {tip !== null && <line x1={x(tip)} x2={x(tip)} y1={pad.t} y2={pad.t + ih} stroke={AXIS} />}
          {pts.length > 1 && <path d={`${smooth(pts)} V${pad.t + ih} H${pts[0][0]} Z`} fill={SERIES} opacity={0.08} />}
          {prevPts.length > 1 && <path d={smooth(prevPts)} fill="none" stroke={PREV} strokeWidth={1.75} strokeDasharray="0.1 4.5" strokeLinecap="round" />}
          <path d={smooth(pts)} fill="none" stroke={SERIES} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {tip !== null && prev?.[tip] && <circle cx={x(tip)} cy={y(prev[tip].value)} r={4} fill={PREV} stroke="#fff" strokeWidth={2} />}
          {tip !== null && <circle cx={x(tip)} cy={y(data[tip].value)} r={5} fill={SERIES} stroke="#fff" strokeWidth={2} />}
        </svg>
        {tip !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-max rounded-lg bg-white px-3 py-2 text-xs shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_18px_rgb(0_0_0/0.14)]"
            style={x(tip) > W / 2 ? { right: W - x(tip) + 12 } : { left: x(tip) + 12 }}
            role="status"
          >
            {[{ p: data[tip], c: SERIES }, ...(prev?.[tip] ? [{ p: prev[tip], c: PREV }] : [])].map(({ p, c }) => (
              <p key={p.day} className="flex items-center gap-2 leading-5">
                <span className="h-0.5 w-3 rounded" style={{ background: c }} />
                <span className="font-semibold text-ink">{format(p.value)}</span>
                <span className="text-muted">{shortDay(p.day)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      {prev && prev.length > 0 && data.length > 0 && (
        <p className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded bg-brand" /> {shortDay(data[0].day)} – {shortDay(data[data.length - 1].day)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3.5 border-t-2 border-dotted" style={{ borderColor: PREV }} /> {shortDay(prev[0].day)} – {shortDay(prev[prev.length - 1].day)}
          </span>
        </p>
      )}
    </div>
  );
}

/** Part-to-whole ring. Colours belong to the entry (passed in), and the legend carries every value. */
export function Donut({ rows, total, format, empty }: { rows: { key: string; value: number; color: string }[]; total: string; format: (v: number) => string; empty: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const titleId = useId();
  const sum = rows.reduce((n, r) => n + r.value, 0);
  const R = 62;
  const C = 2 * Math.PI * R;
  const gap = rows.length > 1 ? 2.5 : 0;
  const starts = rows.map((_, i) => rows.slice(0, i).reduce((n, r) => n + r.value, 0));
  if (!sum) return <p className="py-14 text-center text-sm text-muted">{empty}</p>;
  const focus = rows.find((r) => r.key === hover);
  return (
    <div>
      <div className="relative mx-auto w-44">
        <svg viewBox="0 0 160 160" className="block w-full -rotate-90" role="img" aria-labelledby={titleId}>
          <title id={titleId}>{rows.map((r) => `${r.key}: ${format(r.value)}`).join(", ")}</title>
          {rows.map((r, i) => {
            const len = Math.max(1, (r.value / sum) * C - gap);
            return (
              <circle
                key={r.key}
                cx={80}
                cy={80}
                r={R}
                fill="none"
                stroke={r.color}
                strokeWidth={hover === r.key ? 17 : 14}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-(starts[i] / sum) * C}
                opacity={hover && hover !== r.key ? 0.4 : 1}
                className="transition-all"
                onPointerEnter={() => setHover(r.key)}
                onPointerLeave={() => setHover(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-9 text-center">
          <p className="text-sm font-bold leading-tight">{focus ? format(focus.value) : total}</p>
          <p className="text-xs leading-tight text-muted">{focus ? `${Math.round((focus.value / sum) * 100)}% · ${focus.key}` : "Total"}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 text-[13px]">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-2" onPointerEnter={() => setHover(r.key)} onPointerLeave={() => setHover(null)}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate text-ink-soft">{r.key}</span>
            <span className="tabular-nums">{format(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars, value in text ink. With `prev`, a grey bar shows the period before. */
export function RankBars({ rows, format = (v) => v.toLocaleString("en-PK"), empty = "No data yet" }: { rows: { key: string; value: number; note?: string; prev?: number }[]; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.prev ?? 0)));
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} title={`${r.key}: ${format(r.value)}${r.prev !== undefined ? ` (previous period ${format(r.prev)})` : ""}${r.note ? ` · ${r.note}` : ""}`}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-ink">{r.key}</span>
            <span className="shrink-0 tabular-nums text-ink-soft">
              {format(r.value)} {r.prev !== undefined && <Delta now={r.value} prev={r.prev} />}
              {r.note && <span className="ml-1.5 text-xs text-muted">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-r bg-brand" style={{ width: `${Math.max(0.5, (r.value / max) * 100)}%` }} />
          {r.prev !== undefined && r.prev > 0 && <div className="mt-0.5 h-1.5 rounded-r" style={{ width: `${(r.prev / max) * 100}%`, background: "#cfcfd3" }} />}
        </li>
      ))}
    </ul>
  );
}

/** Visit → cart → checkout → order, each step as a share of all sessions. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const base = steps[0]?.value ?? 0;
  const share = (v: number) => (base ? v / base : 0);
  return (
    <ol className="grid grid-cols-4 divide-x divide-line">
      {steps.map((s) => (
        <li key={s.label} className="flex flex-col px-2 first:pl-0 last:pr-0">
          <span className="min-h-8 text-xs leading-4 text-muted">{s.label}</span>
          <span className="mt-1 text-[15px] font-semibold">{base ? `${(share(s.value) * 100).toFixed(share(s.value) < 0.1 && s.value ? 1 : 0)}%` : "—"}</span>
          <span className="text-xs tabular-nums text-muted">{s.value.toLocaleString("en-PK")}</span>
          <span className="mt-3 flex h-28 items-end">
            <span className="block w-full rounded-t bg-brand" style={{ height: `${Math.min(100, Math.max(1.5, share(s.value) * 100))}%`, opacity: base ? 1 : 0.15 }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
