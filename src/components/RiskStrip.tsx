"use client";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Allergy, BodyArea, Condition, Medication } from "@/lib/types";
import { Icon } from "@/components/app/icons";

const THINNERS = ["warfarin", "acenocoumarol", "apixaban", "rivaroxaban", "dabigatran", "heparin", "clopidogrel", "aspirin"];

/** Whether a medicine name is a blood thinner, for the risk strip and the check in card. */
export const isBloodThinner = (name: string) => THINNERS.some((x) => name.toLowerCase().includes(x));

const chip = "inline-flex items-center gap-4 rounded-pill border-panel px-12 py-4 font-sans text-caption font-semibold text-ink";

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <span className="mr-4 font-num text-micro uppercase tracking-label text-dim-2">{label}</span>
      {children}
    </div>
  );
}

/** Always on top of the chart: the things a doctor must not miss. Empty lists say so, they never read as fine. */
export function RiskStrip({ allergies, meds, conditions, areas, allergiesKnown }: { allergies: Allergy[]; meds: Medication[]; conditions: Condition[]; areas: BodyArea[]; allergiesKnown: boolean }) {
  const { t } = useT();
  const thinners = meds.filter((m) => isBloodThinner(m.name));
  const unwell = areas.filter((a) => a.status === "unwell");
  const implants = areas.filter((a) => a.status === "implant" || a.status === "operated");
  const active = conditions.filter((c) => c.status === "active");
  return (
    <section aria-label={t("risk.title")} className="sticky top-0 z-10 -mx-4 mb-22 rounded-panel border-hair border-rule bg-surface px-22 py-14 lg:-mx-0">
      <div className="flex flex-wrap items-center gap-x-26 gap-y-10">
        <Group label={t("chart.allergies")}>
          {allergies.length === 0
            ? <span className={cn(chip, "sev-not-checked text-dim-2")}><Icon name="unknown" size={12} />{allergiesKnown ? t("risk.none_recorded") : t("risk.not_asked")}</span>
            : allergies.map((a) => <span key={a.id} className={cn(chip, "sev-stop")}><Icon name="alert" size={12} />{a.substance}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</span>)}
        </Group>
        {thinners.length > 0 && (
          <Group label={t("risk.thinners")}>
            {thinners.map((m) => <span key={m.id} className={cn(chip, "sev-check")}>{m.name} {m.dose_text}</span>)}
          </Group>)}
        {active.length > 0 && (
          <Group label={t("chart.conditions")}>
            {active.slice(0, 4).map((c) => <span key={c.id} className={cn(chip, "border-rule bg-ink-wash")}>{c.name}</span>)}
          </Group>)}
        {(unwell.length > 0 || implants.length > 0) && (
          <Group label={t("risk.body")}>
            {unwell.map((b) => <span key={b.id} className={cn(chip, "sev-check")}>{[b.side, b.area].filter(Boolean).join(" ")}</span>)}
            {implants.map((b) => <span key={b.id} className={cn(chip, "sev-info")}>{t(`risk.${b.status}`)}: {[b.side, b.area].filter(Boolean).join(" ")}</span>)}
          </Group>)}
      </div>
    </section>
  );
}
