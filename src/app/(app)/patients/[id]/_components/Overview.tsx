"use client";
import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import { fmtDate } from "@/lib/format";
import type { Allergy, BodyArea, CareItem, Condition, Lab, Medication, MonitoringSeries, VitalSummary } from "@/lib/types";
import { Button } from "@/components/ui";
import { Helper, Panel, PanelHeader, Skeleton } from "@/components/app/primitives";
import { isBloodThinner } from "@/lib/risk";
import { loadSeries } from "../../_components/series";
import { Spark } from "../../_components/Spark";

const ORDER = ["heart_rate", "blood_pressure", "blood_glucose", "steps", "sleep_hours"];
const OUT = (f?: string) => !!f && f !== "normal" && f !== "unknown";

/** What matters now: risks, current medicines, latest vitals, what is next, results waiting. Everything else is a tab away. */
export function Overview({ id, allergies, conditions, meds, areas, vitals, care, labs, go }: {
  id: string; allergies: Allergy[]; conditions: Condition[]; meds: Medication[]; areas: BodyArea[]; vitals: VitalSummary[]; care: CareItem[]; labs: Lab[]; go: (tab: string) => void;
}) {
  const { t, lang } = useT();
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  useEffect(() => { loadSeries(id).then(setSeries).catch(() => setSeries([])); }, [id]);
  const waiting = labs.filter((l) => l.status === "draft");
  const next = [...care].filter((c) => c.status === "pending" && c.due_on).sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? ""))[0];
  const thinners = meds.filter((m) => isBloodThinner(m.name));
  const unwell = areas.filter((a) => a.status === "unwell" || a.status === "implant" || a.status === "operated");
  const tiles = [...vitals].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)).slice(0, 6);
  const risks = allergies.length + thinners.length + unwell.length;

  return (
    <div className="grid gap-18 lg:grid-cols-12">
      <div className="flex flex-col gap-18 lg:col-span-7">
        <Panel>
          <PanelHeader title={t("pc.risks")} meta={risks || undefined} />
          {risks === 0 ? <Helper>{t("pc.no_risks")}</Helper> : (
            <ul className="m-0 flex list-none flex-col p-0 font-sans text-body-s">
              {allergies.map((a) => <li key={a.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 last:border-b-0"><span><span className="font-semibold text-ink">{a.substance}</span>{a.reaction ? `, ${a.reaction}` : ""}</span><span className="sev-stop rounded-pill border-hair px-10 py-2 text-caption font-semibold">{t("chart.allergies")}</span></li>)}
              {thinners.map((m) => <li key={m.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 last:border-b-0"><span className="font-semibold text-ink">{m.name} <span className="font-normal text-dim-2">{m.dose_text}</span></span><span className="sev-check rounded-pill border-hair px-10 py-2 text-caption font-semibold">{t("risk.thinners")}</span></li>)}
              {unwell.map((b) => <li key={b.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 last:border-b-0"><span className="capitalize text-ink">{[b.side, b.area].filter(Boolean).join(" ")}</span><span className="sev-info rounded-pill border-hair px-10 py-2 text-caption font-semibold">{t(`risk.${b.status === "unwell" ? "body" : b.status}`)}</span></li>)}
            </ul>)}
        </Panel>
        <Panel>
          <PanelHeader title={t("chart.vitals")} meta={<button type="button" onClick={() => go("monitoring")} className="rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("pc.all_monitoring")}</button>} />
          {tiles.length === 0 ? <Helper>{t("common.none")}</Helper> : (
            <ul className="m-0 grid list-none grid-cols-2 gap-10 p-0 xl:grid-cols-3">
              {tiles.map((v) => {
                const s = series?.find((x) => x.type === v.type);
                const out = OUT(v.latest.flag);
                return (
                  <li key={v.type} className="flex flex-col rounded-notice bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)] px-14 py-12">
                    <span className="font-sans text-caption text-dim-2">{t(`peek.series.${v.type}`)}</span>
                    <span className="mt-2 whitespace-nowrap font-sans text-[24px] font-semibold leading-none tracking-[-0.02em] text-ink">{v.latest.value}{v.latest.value2 != null ? `/${v.latest.value2}` : ""} <span className="text-caption font-normal text-dim-2">{v.unit}</span></span>
                    <span className="mt-8 flex items-end justify-between gap-6">
                      {out ? <span className="sev-check rounded-pill border-hair px-8 text-[12px] font-semibold">{t(`roster.flag.${v.latest.flag}`)}</span> : <span className="text-[12px] text-dim-2">{t("pc.avg7", { n: v.avg_7d })}</span>}
                      {series ? <Spark values={(s?.points ?? []).map((p) => p.value)} width={64} height={24} /> : <Skeleton className="h-[24px] w-[64px]" />}
                    </span>
                  </li>);
              })}
            </ul>)}
        </Panel>
      </div>
      <div className="flex flex-col gap-18 lg:col-span-5">
        <Panel>
          <PanelHeader title={t("pc.medicines_now")} meta={meds.length || undefined} />
          {meds.length === 0 ? <Helper>{t("common.none")}</Helper> : (
            <ul className="m-0 list-none p-0">
              {meds.slice(0, 5).map((m) => <li key={m.id} className="flex items-baseline justify-between gap-10 border-b border-rule py-10 font-sans text-body-s last:border-b-0"><span className="min-w-0 truncate font-semibold text-ink">{m.name} <span className="font-normal text-dim-2">{m.dose_text}</span></span><span className="flex-none text-caption text-dim-2">{m.times.join(" ")}</span></li>)}
            </ul>)}
          {meds.length > 5 && <button type="button" onClick={() => go("medicines")} className="mt-10 self-start rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("desk.show_all", { n: meds.length })}</button>}
        </Panel>
        <Panel>
          <PanelHeader title={t("pc.next")} />
          {next ? <p className="m-0 font-sans text-body-s text-ink"><span className="font-semibold">{next.text}</span><span className="mt-2 block text-caption text-dim-2">{fmtDate(next.due_on!, lang, { day: "numeric", month: "long" })}</span></p> : <Helper>{t("pc.nothing_next")}</Helper>}
        </Panel>
        <Panel>
          <PanelHeader title={t("pc.results_waiting")} meta={waiting.length || undefined} />
          {waiting.length === 0 ? <Helper>{t("peek.no_labs")}</Helper> : (
            <>
              <ul className="m-0 list-none p-0">{waiting.slice(0, 3).map((l) => <li key={l.id} className="flex justify-between border-b border-rule py-8 font-sans text-body-s last:border-b-0"><span>{l.analyte}</span><span className="text-dim-2">{l.value} {l.unit}</span></li>)}</ul>
              <div className="mt-12"><Button variant="ghost" onClick={() => go("records")}>{t("pc.review")}</Button></div>
            </>)}
        </Panel>
      </div>
    </div>
  );
}
