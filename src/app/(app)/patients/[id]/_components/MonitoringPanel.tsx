"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { fmtDate, timeAgo } from "@/lib/format";
import type { MonitoringSeries } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Helper, Panel, PillTabs, Skeleton } from "@/components/app/primitives";
import { loadSeries, loadSeriesRange } from "../../_components/series";
import { TrendChart } from "./charts";

const ORDER = ["heart_rate", "blood_pressure", "blood_glucose", "steps", "sleep_hours"];
const OUT = (f?: string) => !!f && f !== "normal" && f !== "unknown";

const RANGES = [14, 30, 90, 365] as const;
type Range = (typeof RANGES)[number];

/** Every reading the patient's devices sent in the chosen range (14 days to a year), one flat chart each. */
export function MonitoringPanel({ id, liveKey = 0 }: { id: string; liveKey?: number }) {
  const { t, lang } = useT();
  const [days, setDays] = useState<Range>(14);
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  const shown = useRef("");
  useEffect(() => {
    let live = true;
    if (shown.current !== `${id}-${days}`) { shown.current = `${id}-${days}`; setSeries(null); }   // a refresh after a live frame keeps the charts on screen
    loadSeriesRange(id, days).then((s) => { if (live) setSeries(s); }).catch(() => { if (live) setSeries([]); });
    return () => { live = false; };
  }, [id, days, liveKey]);
  const switcher = (
    <div className="mb-16"><PillTabs label={t("monitor.range_label")} value={String(days)} onChange={(v) => setDays(Number(v) as Range)} items={RANGES.map((r) => ({ value: String(r), label: t(`monitor.range.d${r}`) }))} /></div>
  );
  if (!series) return <div>{switcher}<div className="grid grid-cols-2 gap-24">{[0, 1].map((i) => <Skeleton key={i} className="h-card w-full rounded-panel" />)}</div></div>;
  if (series.length === 0) return <div>{switcher}<Panel><Helper>{t("monitor.no_readings")}</Helper></Panel></div>;
  const sorted = [...series].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  return (
    <div>
      {switcher}
      <p className="m-0 mb-16 flex flex-wrap items-center gap-16 font-sans text-caption text-dim-2">
        <span className="inline-flex items-center gap-8"><span aria-hidden className="block h-12 w-24 rounded-xs bg-[color-mix(in_srgb,var(--mint)_25%,transparent)]" />{t("pc.band")}</span>
        <span className="inline-flex items-center gap-8"><span aria-hidden className="block h-8 w-8 rounded-pill bg-[var(--caution)]" />{t("pc.out_of_range")}</span>
      </p>
      <div className="grid grid-cols-2 gap-24">
        {sorted.map((s) => {
          const vals = s.points.map((p) => p.value);
          const last = s.points[s.points.length - 1];
          const outs = s.points.filter((p) => OUT(p.flag)).length;
          return (
            <Panel key={s.type}>
              <div className="flex items-start justify-between gap-8">
                <div>
                  <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t(`peek.series.${s.type}`)}</h3>
                  <p className="m-0 mt-4 whitespace-nowrap font-sans text-h2 font-semibold leading-none tracking-disp text-ink">{last ? `${last.value}${last.value2 != null ? `/${last.value2}` : ""}` : "–"} <span className="text-caption font-normal text-dim-2">{s.unit}</span></p>
                </div>
                {outs > 0 && <span className="sev-check rounded-pill border-hair px-12 py-2 font-sans text-caption font-semibold">{t("chart.abnormal", { n: outs })}</span>}
              </div>
              <div className="mt-16"><TrendChart points={s.points} label={t(`peek.series.${s.type}`)} /></div>
              <p className="m-0 mt-8 flex justify-between font-sans text-xs text-dim-2"><span>{s.points[0] ? fmtDate(s.points[0].measured_at ?? "", lang) : ""}</span><span>{vals.length ? t("peek.range", { min: Math.min(...vals), max: Math.max(...vals) }) : ""}</span></p>
              <p className="m-0 mt-8 font-sans text-caption text-dim-2">{s.last_synced_at ? t("monitor.synced", { when: timeAgo(s.last_synced_at, lang) }) : <Badge tone="unknown">{t("roster.never")}</Badge>}</p>
            </Panel>);
        })}
      </div>
    </div>
  );
}
