"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { isStale, timeAgo } from "@/lib/format";
import type { MonitoringSeries, RosterRow } from "@/lib/types";
import { Avatar } from "@/components/app/primitives";
import { Spark } from "./Spark";
import { seriesFor, useSeriesWhenVisible } from "./series";

const KEYS = ["heart_rate", "blood_pressure", "glucose", "steps"] as const;

/** The one reading worth a glance: the first out-of-range vital, otherwise the heart rate, otherwise anything reported. */
function headline(r: RosterRow) {
  const entries = KEYS.map((k) => [k, r.vitals?.[k] ?? (k === "glucose" ? r.vitals?.blood_glucose : undefined)] as const).filter(([, v]) => v);
  return entries.find(([, v]) => !!v && !!v.flag && v.flag !== "normal" && v.flag !== "unknown") ?? entries.find(([k]) => k === "heart_rate") ?? entries[0] ?? null;
}

/**
 * One patient, kept short: who, the one line that matters, one reading with its 14 days, a status chip. The whole card is
 * one link to the chart; "Open chart" is only the visual cue for it.
 */
export function PatientCard({ r }: { r: RosterRow }) {
  const { t, lang } = useT();
  const active = r.access.active;
  const { ref, series, conditions } = useSeriesWhenVisible(r.patient_id, active);
  const stale = r.last_synced_at ? isStale(r.last_synced_at) : false;
  const name = r.name ?? r.patient_id.slice(0, 8);
  const head = active ? headline(r) : null;
  const [hk, hv] = head ?? [null, null];
  const out = !!hv && !!hv.flag && hv.flag !== "normal" && hv.flag !== "unknown";
  const hs: MonitoringSeries | null = hk ? seriesFor(series, hk) : null;
  const val = hv ? `${Math.round(hv.value * 10) / 10}${hv.value2 != null ? `/${Math.round(hv.value2)}` : ""}` : null;
  const flags = r.open_flags ?? 0;
  const matters = [conditions?.[0], out ? t(`roster.flag.${hv!.flag}`) + " " + t(`roster.vital.${hk}`).toLowerCase() : null, flags > 0 ? t("roster.flags_n", { n: flags }) : null].filter(Boolean) as string[];
  const line = matters.length ? matters.join(" · ") : t("patients.nothing");

  return (
    <Link ref={ref as React.RefObject<HTMLAnchorElement>} href={`/patients/${r.patient_id}`} aria-label={name}
      className={cn("flex min-h-card w-full flex-col rounded-panel border-hair border-rule p-panel text-ink no-underline transition-[border-color] duration-hover ease-out hover:border-pine-2", active ? "bg-surface" : "bg-[color-mix(in_srgb,var(--surface)_55%,var(--bg))]")}>
      <span className="flex h-72 flex-none items-center gap-16">
        <Avatar name={name} seed={r.patient_id} age={r.age} size={56} />
        <span className="min-w-0">
          <span className="line-clamp-2 break-words font-serif text-h4 font-medium text-ink" title={name}>{name}</span>
          <span className="mt-2 block font-sans text-caption text-dim-2">{r.age != null ? t("desk.age", { age: r.age }) : "–"}</span>
        </span>
      </span>

      {active ? (
        <>
          <span className={cn("mt-12 block truncate font-sans text-body-s", matters.length ? "text-ink" : "text-dim-2")} title={line}>{line}</span>
          <span className="mt-auto block rounded-lg bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)] px-16 py-12">
            {hv && hk ? (
              <span className="grid grid-cols-[minmax(0,1fr)_56px] items-center gap-12">
                <span className="min-w-0">
                  <span className="block truncate font-sans text-caption text-dim-2">{t(`roster.vital.${hk}`)}</span>
                  <span className="mt-2 block whitespace-nowrap font-sans text-h4 font-semibold leading-none tracking-disp text-ink">{val} <span className="text-caption font-normal text-dim-2">{hv.unit}</span></span>
                </span>
                <Spark values={(hs?.points ?? []).map((p) => p.value)} width={56} height={32} />
              </span>
            ) : <span className="block font-sans text-body-s text-dim-2">{t("roster.not_reported")}</span>}
          </span>
        </>
      ) : (
        <span className="mt-12 block font-sans text-body-s text-dim-2">{t("roster.ended_help")}</span>
      )}

      <span className="mt-16 flex items-center justify-between gap-8">
        <span className={cn("inline-flex h-24 items-center whitespace-nowrap rounded-pill border-hair px-12 font-sans text-xs font-medium",
          !active ? "border-dashed border-dim text-dim-2" : !r.last_synced_at ? "border-dashed border-dim text-dim-2" : stale ? "sev-check" : "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_22%,transparent)] text-pine")}>
          {!active ? t("roster.ended") : !r.last_synced_at ? t("roster.never") : t("roster.synced_ago", { when: timeAgo(r.last_synced_at, lang) })}
        </span>
        <span aria-hidden className="flex-none font-sans text-caption font-semibold text-ink underline underline-offset-4 decoration-[color-mix(in_srgb,var(--ink)_30%,transparent)]">{t("desk.open_chart")}</span>
      </span>
    </Link>
  );
}
