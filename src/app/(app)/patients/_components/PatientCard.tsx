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

/** One patient, kept short: who, the one line that matters, one reading with its 14 days, a status chip. Details live in the peek. */
export function PatientCard({ r, onPeek }: { r: RosterRow; onPeek: () => void }) {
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

  const open = (e: React.MouseEvent | React.KeyboardEvent) => { if ((e.target as HTMLElement).closest("a,button")) return; onPeek(); };
  return (
    <article ref={ref as React.RefObject<HTMLElement>} role="button" tabIndex={0} aria-label={name} onClick={open} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onPeek(); }}
      className={cn("flex h-[286px] cursor-pointer flex-col rounded-panel border-hair border-rule p-22 transition-[border-color,box-shadow] duration-hover ease-out hover:border-[color-mix(in_srgb,var(--pine-2)_35%,transparent)] hover:shadow-[0_18px_36px_-24px_rgb(4_33_29/0.35)]", active ? "bg-surface" : "bg-[color-mix(in_srgb,var(--surface)_55%,var(--bg))]")}>
      <header className="flex items-center gap-14">
        <Avatar name={name} seed={r.patient_id} age={r.age} size={56} />
        <div className="min-w-0">
          <h3 className="m-0 line-clamp-2 break-words font-serif text-[18px] font-medium leading-[1.2] text-ink" title={name}>{name}</h3>
          <p className="m-0 mt-2 font-sans text-caption text-dim-2">{r.age != null ? t("desk.age", { age: r.age }) : "–"}</p>
        </div>
      </header>

      {active ? (
        <>
          <p className={cn("m-0 mt-14 line-clamp-1 font-sans text-body-s", matters.length ? "text-ink" : "text-dim-2")}>{matters.length ? matters.join(" · ") : t("patients.nothing")}</p>
          <div className="mt-auto rounded-notice bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)] px-14 py-10">
            {hv && hk ? (
              <div className="flex items-center justify-between gap-10">
                <div className="min-w-0">
                  <p className="m-0 font-sans text-caption text-dim-2">{t(`roster.vital.${hk}`)}</p>
                  <p className="m-0 mt-2 whitespace-nowrap font-sans text-[24px] font-semibold leading-none tracking-[-0.02em] text-ink">{val} <span className="text-caption font-normal text-dim-2">{hv.unit}</span></p>
                </div>
                <Spark values={(hs?.points ?? []).map((p) => p.value)} width={84} height={34} />
              </div>
            ) : <p className="m-0 font-sans text-body-s text-dim-2">{t("roster.not_reported")}</p>}
          </div>
        </>
      ) : (
        <p className="m-0 mt-14 font-sans text-body-s text-dim-2">{t("roster.ended_help")}</p>
      )}

      <footer className="mt-14 flex items-center justify-between gap-10">
        <span className={cn("inline-flex items-center gap-6 whitespace-nowrap rounded-pill border-hair px-10 py-2 font-sans text-[12px] font-medium",
          !active ? "border-dashed border-dim text-dim-2" : !r.last_synced_at ? "border-dashed border-dim text-dim-2" : stale ? "sev-check" : "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_22%,transparent)] text-pine")}>
          {!active ? t("roster.ended") : !r.last_synced_at ? t("roster.never") : t("roster.synced_ago", { when: timeAgo(r.last_synced_at, lang) })}
        </span>
        <Link href={`/patients/${r.patient_id}`} className="rounded-xs font-sans text-caption font-semibold text-ink underline underline-offset-[3px] decoration-[color-mix(in_srgb,var(--ink)_30%,transparent)] hover:decoration-[var(--ink)]">{t("desk.open_chart")}</Link>
      </footer>
    </article>
  );
}
