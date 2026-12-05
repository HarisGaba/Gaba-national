"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Minimal chart pieces for the admin (dataviz rules: single series = one hue, no legend,
 * thin marks with 2px gaps, recessive grid/axis, hover tooltip on every bar, table fallback).
 * Series colour is the brand red (validated: passes contrast & band on white).
 */
const SERIES = "var(--color-brand)";
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const INK_2 = "#666666";

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/** Vertical bar chart over days, with a hover tooltip per bar. */
export function DailyBars({ data, format = (v) => v.toLocaleString("en-PK"), label }: { data: { day: string; value: number }[]; format?: (v: number) => string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the container's real pixel width so axis text stays readable on phones.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 180;
  const pad = { l: 36, r: 8, t: 10, b: 22 };
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.max(2, slot - 2); // 2px gap between bars
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  // Whole-number ticks only, without duplicates (small counts like 0–1 get just 0 and 1).
  const ticks = [...new Set([0, Math.round(max / 2), max])].filter((t, i, a) => i === 0 || t > a[i - 1]);
  const every = Math.ceil(data.length / Math.max(3, Math.floor(W / 80)));
  const short = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-PK", { day: "numeric", month: "short" });

  return (
    <div ref={box} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={`${label} per day`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill={INK_2}>
              {t >= 1000 ? `${Math.round(t / 1000)}k` : Math.round(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * slot + 1;
          const h = Math.max(0, pad.t + ih - y(d.value));
          const r = Math.min(4, bw / 2, h);
          const top = pad.t + ih - h;
          return (
            <g key={d.day}>
              {h > 0 && (
                <path
                  d={`M${x},${pad.t + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${pad.t + ih} Z`}
                  fill={SERIES}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              {i % every === 0 && (
                <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill={INK_2}>
                  {short(d.day)}
                </text>
              )}
              {/* Hit target: the whole column, bigger than the bar */}
              <rect x={pad.l + i * slot} y={pad.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${short(d.day)}: ${format(d.value)}`} />
            </g>
          );
        })}
      </svg>
      {hover !== null && data[hover] && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-line bg-white px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${((pad.l + hover * slot + slot / 2) / W) * 100}%` }}
        >
          <span className="block text-muted">{short(data[hover].day)}</span>
          <span className="font-semibold text-ink">
            {format(data[hover].value)} {label.toLowerCase()}
          </span>
        </div>
      )}
    </div>
  );
}

/** Ranked horizontal bars with the value in text ink beside each bar. */
export function RankBars({ rows, format = (v) => v.toLocaleString("en-PK"), empty = "No data yet" }: { rows: { key: string; value: number; note?: string }[]; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} title={`${r.key}: ${format(r.value)}${r.note ? ` · ${r.note}` : ""}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{r.key}</span>
            <span className="shrink-0 tabular-nums text-ink-soft">
              {format(r.value)}
              {r.note && <span className="ml-1.5 text-xs text-muted">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#f1f1f1]">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: SERIES }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
