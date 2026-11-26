"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { fmtDate, fmtTime, isStale, timeAgo } from "@/lib/format";
import type { MonitoringSeries, RosterRow, RosterVital } from "@/lib/types";
import { Button } from "@/components/ui";
import { Avatar, Bar } from "@/components/app/primitives";
import { Spark } from "./Spark";
import { seriesFor, useSeriesWhenVisible } from "./series";

const TILES = [["heart_rate", "roster.vital.heart_rate"], ["blood_pressure", "roster.vital.blood_pressure"], ["glucose", "roster.vital.glucose"], ["steps", "roster.vital.steps"]] as const;

const sameDay = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export function VitalTile({ label, v, series, lang, t }: { label: string; v: RosterVital | null | undefined; series: MonitoringSeries | null; lang: string; t: (k: string) => string }) {
  const out = v?.flag && v.flag !== "normal" && v.flag !== "unknown";
  const val = v ? `${Math.round(v.value * 10) / 10}${v.value2 != null ? `/${Math.round(v.value2)}` : ""}` : null;
  return (
    <div className="flex min-w-0 flex-col justify-between rounded-notice bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)] px-14 py-12">
      <span className="truncate font-sans text-caption text-dim-2">{label}</span>
      {v ? (
        <>
          <span className="mt-4 flex items-baseline gap-4 whitespace-nowrap"><span className="font-sans text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">{val}</span><span className="font-sans text-caption text-dim-2">{v.unit}</span></span>
          {out && <span className="mt-4 inline-flex w-fit rounded-pill bg-[var(--check-bg)] px-8 text-[12px] font-semibold text-caution">{t(`roster.flag.${v!.flag}`)}</span>}
          <span className="mt-6 flex items-end justify-between gap-6">
            <span className="font-sans text-[12px] text-dim-2">{fmtTime(v.measured_at, lang)}</span>
            <Spark values={(series?.points ?? []).map((p) => p.value)} />
          </span>
        </>
      ) : <span className="mt-4 font-sans text-[26px] leading-none text-dim-2" aria-label={t("roster.not_reported")}>{"–"}</span>}
    </div>
  );
}

/** One patient: who, access, last sync, four vitals, medicines taken, open safety questions and two actions. Clicking the card opens the peek. */
export function PatientCard({ r, onPeek, onUpdate }: { r: RosterRow; onPeek: () => void; onUpdate: () => void }) {
  const { t, lang } = useT();
  const active = r.access.active;
  const { ref, series } = useSeriesWhenVisible(r.patient_id, active);
  const stale = r.last_synced_at ? isStale(r.last_synced_at) : false;
  const language = r.language ? (new Intl.DisplayNames([lang], { type: "language" }).of(r.language) ?? r.language) : null;
  const until = r.access.until ? (sameDay(r.access.until) ? fmtTime(r.access.until, lang) : fmtDate(r.access.until, lang)) : null;
  const adherence = r.adherence_7d == null ? null : Math.round(r.adherence_7d <= 1 ? r.adherence_7d * 100 : r.adherence_7d);
  const name = r.name ?? r.patient_id.slice(0, 8);

  const open = (e: React.MouseEvent | React.KeyboardEvent) => { if ((e.target as HTMLElement).closest("a,button")) return; onPeek(); };
  return (
    <article ref={ref as React.RefObject<HTMLElement>} role="button" tabIndex={0} aria-label={name} onClick={open} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onPeek(); }}
      className={cn("flex h-full cursor-pointer flex-col rounded-panel border-hair border-rule p-22 transition-[border-color,box-shadow] duration-hover ease-out hover:border-[color-mix(in_srgb,var(--pine-2)_35%,transparent)] hover:shadow-[0_18px_36px_-24px_rgb(4_33_29/0.35)]", active ? "bg-surface" : "bg-[color-mix(in_srgb,var(--surface)_55%,var(--bg))]")}>
      <header className="flex items-start gap-12">
        <Avatar name={name} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 break-words font-serif text-[20px] font-medium leading-[1.2] text-ink">{name}</h3>
          <p className="m-0 mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 font-sans text-caption text-dim-2">
            {r.age != null && <span>{t("desk.age", { age: r.age })}</span>}
            {language && <span className="rounded-pill bg-ink-wash px-8 py-[1px] text-[12px] font-medium text-ink">{language}</span>}
          </p>
        </div>
      </header>

      {!active ? (
        <>
          <p className="m-0 mt-14"><span className="inline-flex rounded-pill border-hair border-dashed border-dim px-10 py-2 font-sans text-[12px] font-medium text-dim-2">{t("roster.ended")}</span></p>
          <p className="m-0 mt-10 font-sans text-body-s text-dim-2">{t("roster.ended_help")}</p>
        </>
      ) : (
        <>
          <div className="mt-14 flex items-center justify-between gap-10">
          <p className="m-0 flex items-center gap-8 font-sans text-caption text-dim-2">
            {r.last_synced_at
              ? <><span aria-hidden className={cn("block h-[8px] w-[8px] rounded-pill", stale ? "bg-[var(--caution)]" : "bg-pine-2")} /><span className={stale ? "font-medium text-caution" : undefined}>{t("roster.synced_ago", { when: timeAgo(r.last_synced_at, lang) })}</span></>
              : <><span aria-hidden className="block h-[8px] w-[8px] rounded-pill border-hair border-dashed border-dim" /><span>{t("roster.never")}</span></>}
          </p>
          <span className={cn("flex-none whitespace-nowrap rounded-pill border-hair px-10 py-2 font-sans text-[12px] font-medium", active ? "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_22%,transparent)] text-pine" : "border-dashed border-dim text-dim-2")}>
          {active ? (until ? t("roster.access_until", { time: until }) : t("roster.access_active")) : t("roster.ended")}
        </span>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-10">
            {TILES.map(([k, lk]) => <VitalTile key={k} label={t(lk)} v={r.vitals?.[k] ?? (k === "glucose" ? r.vitals?.blood_glucose : undefined)} series={seriesFor(series, k)} lang={lang} t={t} />)}
          </div>
          <div className="mt-14">
            <div className="mb-6 flex items-baseline justify-between font-sans text-caption text-dim-2"><span>{t("roster.col.adherence")}</span><span className="font-semibold text-ink">{adherence == null ? "–" : `${adherence}%`}</span></div>
            {adherence == null ? <div className="h-track rounded-pill border-hair border-dashed border-line" /> : <Bar percent={adherence} fill="bg-pine-2" label={t("roster.adherence_label", { n: adherence })} />}
          </div>
          {(r.open_flags ?? 0) > 0 && <p className="m-0 mt-12"><span className="sev-check inline-flex rounded-pill border-hair px-10 py-2 font-sans text-caption font-semibold">{t("roster.flags_n", { n: r.open_flags ?? 0 })}</span></p>}
        </>)}

      <footer className="mt-auto flex gap-8 pt-18">
        <Link href={`/patients/${r.patient_id}`} className="inline-flex flex-1 items-center justify-center rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.open_chart")}</Link>
        {active && <Button variant="ghost" className="flex-1 px-14" onClick={onUpdate}>{t("update.action")}</Button>}
      </footer>
    </article>
  );
}
