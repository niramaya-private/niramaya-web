"use client";
import { useT } from "@/i18n";
import type { Allergy, BodyArea, Condition, Medication } from "@/lib/types";

const THINNERS = ["warfarin", "acenocoumarol", "apixaban", "rivaroxaban", "dabigatran", "heparin", "clopidogrel", "aspirin"];

/** Always on top of the chart: the things a doctor must not miss. Empty lists say so, they never read as fine. */
export function RiskStrip({ allergies, meds, conditions, areas, allergiesKnown }: { allergies: Allergy[]; meds: Medication[]; conditions: Condition[]; areas: BodyArea[]; allergiesKnown: boolean }) {
  const { t } = useT();
  const thinners = meds.filter((m) => THINNERS.some((x) => `${m.name}`.toLowerCase().includes(x)));
  const unwell = areas.filter((a) => a.status === "unwell");
  const implants = areas.filter((a) => a.status === "implant" || a.status === "operated");
  const chip = "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium";
  return (
    <section aria-label={t("risk.title")} className="sticky top-0 z-10 -mx-2 mb-4 rounded-xl border border-line bg-surface/95 px-4 py-3 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("chart.allergies")}</span>
          {allergies.length === 0
            ? <span className={`${chip} border-dashed border-muted/60 text-muted`}>{allergiesKnown ? t("risk.none_recorded") : t("risk.not_asked")}</span>
            : allergies.map((a) => <span key={a.id} className={`${chip} border-stop bg-stop-bg text-stop`}>{a.substance}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</span>)}
        </span>
        {thinners.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("risk.thinners")}</span>
            {thinners.map((m) => <span key={m.id} className={`${chip} border-check bg-check-bg text-check`}>{m.name} {m.dose_text}</span>)}
          </span>)}
        {conditions.filter((c) => c.status === "active").length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("chart.conditions")}</span>
            {conditions.filter((c) => c.status === "active").slice(0, 4).map((c) => <span key={c.id} className={`${chip} border-line bg-wash text-ink`}>{c.name}</span>)}
          </span>)}
        {(unwell.length > 0 || implants.length > 0) && (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("risk.body")}</span>
            {unwell.map((b) => <span key={b.id} className={`${chip} border-check bg-check-bg text-check`}>{[b.side, b.area].filter(Boolean).join(" ")}</span>)}
            {implants.map((b) => <span key={b.id} className={`${chip} border-info bg-info-bg text-info`}>{t(`risk.${b.status}`)}: {[b.side, b.area].filter(Boolean).join(" ")}</span>)}
          </span>)}
      </div>
    </section>
  );
}
