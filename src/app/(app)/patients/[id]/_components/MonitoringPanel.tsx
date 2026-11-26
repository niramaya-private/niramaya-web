"use client";
import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import { fmtDate, timeAgo } from "@/lib/format";
import type { MonitoringSeries } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Helper, Panel, Skeleton } from "@/components/app/primitives";
import { loadSeries } from "../../_components/series";
import { TrendChart } from "./charts";

const ORDER = ["heart_rate", "blood_pressure", "blood_glucose", "steps", "sleep_hours"];
const OUT = (f?: string) => !!f && f !== "normal" && f !== "unknown";

/** Fourteen days of every reading the patient's devices sent, one flat chart each. */
export function MonitoringPanel({ id }: { id: string }) {
  const { t, lang } = useT();
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  useEffect(() => { loadSeries(id).then(setSeries).catch(() => setSeries([])); }, [id]);
  if (!series) return <div className="grid gap-18 lg:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-[240px] w-full rounded-panel" />)}</div>;
  if (series.length === 0) return <Panel><Helper>{t("monitor.no_readings")}</Helper></Panel>;
  const sorted = [...series].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  return (
    <div>
      <p className="m-0 mb-14 flex flex-wrap items-center gap-14 font-sans text-caption text-dim-2">
        <span className="inline-flex items-center gap-6"><span aria-hidden className="block h-[10px] w-[22px] rounded-[4px] bg-[color-mix(in_srgb,var(--mint)_25%,transparent)]" />{t("pc.band")}</span>
        <span className="inline-flex items-center gap-6"><span aria-hidden className="block h-[8px] w-[8px] rounded-pill bg-[var(--caution)]" />{t("pc.out_of_range")}</span>
      </p>
      <div className="grid gap-18 lg:grid-cols-2">
        {sorted.map((s) => {
          const vals = s.points.map((p) => p.value);
          const last = s.points[s.points.length - 1];
          const outs = s.points.filter((p) => OUT(p.flag)).length;
          return (
            <Panel key={s.type}>
              <div className="flex items-start justify-between gap-10">
                <div>
                  <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t(`peek.series.${s.type}`)}</h3>
                  <p className="m-0 mt-4 whitespace-nowrap font-sans text-[30px] font-semibold leading-none tracking-[-0.02em] text-ink">{last ? `${last.value}${last.value2 != null ? `/${last.value2}` : ""}` : "–"} <span className="text-caption font-normal text-dim-2">{s.unit}</span></p>
                </div>
                {outs > 0 && <span className="sev-check rounded-pill border-hair px-10 py-2 font-sans text-caption font-semibold">{t("chart.abnormal", { n: outs })}</span>}
              </div>
              <div className="mt-14"><TrendChart points={s.points} label={t(`peek.series.${s.type}`)} /></div>
              <p className="m-0 mt-6 flex justify-between font-sans text-[12px] text-dim-2"><span>{s.points[0] ? fmtDate(s.points[0].measured_at ?? "", lang) : ""}</span><span>{vals.length ? t("peek.range", { min: Math.min(...vals), max: Math.max(...vals) }) : ""}</span></p>
              <p className="m-0 mt-8 font-sans text-caption text-dim-2">{s.last_synced_at ? t("monitor.synced", { when: timeAgo(s.last_synced_at, lang) }) : <Badge tone="unknown">{t("roster.never")}</Badge>}</p>
            </Panel>);
        })}
      </div>
    </div>
  );
}
