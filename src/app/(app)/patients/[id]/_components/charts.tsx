"use client";
import { useId } from "react";
import type { MonitoringPoint } from "@/lib/types";

const OUT = (f?: string) => !!f && f !== "normal" && f !== "unknown";
const at = (p: MonitoringPoint) => new Date(p.measured_at ?? p.t ?? p.day ?? 0).getTime();

/**
 * A flat 14 day line. The shaded band is the range of the readings the device flagged normal (the API sends flags,
 * not limits), readings flagged high or low are amber dots. No axes, no animation, the range is written by the caller.
 */
export function TrendChart({ points, label, height = 120 }: { points: MonitoringPoint[]; label: string; height?: number }) {
  const uid = useId();
  const w = 560, pad = 10, h = height;
  const pts = [...points].sort((a, b) => at(a) - at(b));
  if (pts.length < 2) return <p className="m-0 font-sans text-body-s text-dim-2">{"–"}</p>;
  const vals = pts.map((p) => p.value);
  const normal = pts.filter((p) => !OUT(p.flag)).map((p) => p.value);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const y = (v: number) => h - pad - ((v - lo) / span) * (h - 2 * pad);
  const x = (i: number) => pad + (i / (pts.length - 1)) * (w - 2 * pad);
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const bandTop = normal.length > 1 ? y(Math.max(...normal)) : null, bandBottom = normal.length > 1 ? y(Math.min(...normal)) : null;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="h-auto w-full">
      <defs><clipPath id={uid}><rect x="0" y="0" width={w} height={h} /></clipPath></defs>
      {bandTop != null && bandBottom != null && <rect x={pad} y={bandTop} width={w - 2 * pad} height={Math.max(2, bandBottom - bandTop)} rx="6" fill="var(--mint)" opacity="0.18" />}
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} stroke="var(--rule)" strokeWidth="1" />
      <polyline points={line} fill="none" stroke="var(--pine-2)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" clipPath={`url(#${uid})`} />
      {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={OUT(p.flag) ? 4.2 : i === pts.length - 1 ? 4.2 : 2.2} fill={OUT(p.flag) ? "var(--caution)" : "var(--pine-2)"} />)}
    </svg>
  );
}

/** A lab value on its reference range: the track is the range, the dot is the value. No range means a dash, never "fine". */
export function RangeBar({ value, low, high }: { value: number; low: number | null; high: number | null }) {
  if (low === null && high === null) return <span className="font-sans text-body-s text-dim-2" aria-label="unknown">{"–"}</span>;
  const lo = low ?? value, hi = high ?? value;
  const span = Math.max(hi - lo, Math.abs(value - lo), Math.abs(value - hi), 1e-6);
  const min = Math.min(lo, value) - span * 0.25, max = Math.max(hi, value) + span * 0.25;
  const pct = (v: number) => `${(((v - min) / (max - min)) * 100).toFixed(1)}%`;
  const out = (low !== null && value < low) || (high !== null && value > high);
  return (
    <span className="relative block h-[14px] w-[140px]" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 rounded-pill bg-ink-wash" />
      <span className="absolute top-1/2 h-[8px] -translate-y-1/2 rounded-pill bg-[color-mix(in_srgb,var(--mint)_45%,transparent)]" style={{ left: pct(lo), width: `${(((hi - lo) / (max - min)) * 100).toFixed(1)}%` }} />
      <span className="absolute top-1/2 h-[12px] w-[12px] -translate-x-1/2 -translate-y-1/2 rounded-pill border-hair border-surface" style={{ left: pct(value), background: out ? "var(--caution)" : "var(--pine-2)" }} />
    </span>
  );
}

export type DoseDay = { day: string; taken: number; total: number };

/** One small square per day: how much of that day's doses were taken. Days with no scheduled dose are empty outlines. */
export function DoseStrip({ days, label }: { days: DoseDay[]; label: string }) {
  return (
    <ul className="m-0 flex list-none gap-4 p-0" aria-label={label}>
      {days.map((d) => {
        const share = d.total ? d.taken / d.total : null;
        return (
          <li key={d.day} title={`${d.day}: ${d.total ? `${d.taken}/${d.total}` : "–"}`}
            className="h-[22px] flex-1 rounded-[6px] border-hair"
            style={share === null ? { borderColor: "var(--rule)", borderStyle: "dashed" } : { borderColor: "transparent", background: share === 0 ? "var(--check-bg)" : `color-mix(in srgb, var(--pine-2) ${Math.round(20 + share * 80)}%, transparent)` }} />);
      })}
    </ul>
  );
}
