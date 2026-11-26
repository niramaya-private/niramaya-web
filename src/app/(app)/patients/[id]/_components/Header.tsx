"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Allergy, Condition, Medication, PatientProfile } from "@/lib/types";
import { Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Avatar } from "@/components/app/primitives";
import { isBloodThinner } from "@/lib/risk";

const chip = "inline-flex items-center gap-4 rounded-pill border-hair px-10 py-2 font-sans text-caption font-semibold text-ink";

/** The one header: who, the flags that matter, and the single next step. */
export function ChartHeader({ id, p, age, allergies, meds, conditions, resumeId, starting, onStart, onSend }: {
  id: string; p: PatientProfile; age: number | null; allergies: Allergy[]; meds: Medication[]; conditions: Condition[];
  resumeId: string | null; starting: boolean; onStart: () => void; onSend: () => void;
}) {
  const { t, lang } = useT();
  const thinners = meds.filter((m) => isBloodThinner(m.name));
  const active = conditions.filter((c) => c.status === "active");
  const language = p.preferred_language ? (new Intl.DisplayNames([lang], { type: "language" }).of(p.preferred_language) ?? p.preferred_language) : null;
  return (
    <header className="mb-22 flex flex-wrap items-center justify-between gap-x-22 gap-y-14 rounded-card border-hair border-rule bg-surface p-22">
      <div className="flex min-w-0 items-center gap-18">
        <Avatar name={p.name ?? "?"} seed={id} age={age} size={72} />
        <div className="min-w-0">
          <h1 className="m-0 break-words font-serif text-h1 text-ink">{p.name ?? "?"}</h1>
          <p className="m-0 mt-4 flex flex-wrap items-center gap-x-10 gap-y-2 font-sans text-body-s text-dim-2">
            {age !== null && <span>{t("chart.age", { age })}</span>}
            {p.sex && <span className="capitalize">{p.sex}</span>}
            {p.blood_group && <span>{p.blood_group}</span>}
            {language && <span className="rounded-pill bg-ink-wash px-8 py-[1px] text-caption font-medium text-ink">{language}</span>}
          </p>
          <ul className="m-0 mt-10 flex list-none flex-wrap gap-6 p-0" aria-label={t("risk.title")}>
            {allergies.map((a) => <li key={a.id} className={cn(chip, "sev-stop")}><Icon name="alert" size={12} />{a.substance}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</li>)}
            {thinners.map((m) => <li key={m.id} className={cn(chip, "sev-check")}>{m.name}</li>)}
            {active.slice(0, 3).map((c) => <li key={c.id} className={cn(chip, "border-rule bg-ink-wash")}>{c.name}</li>)}
            {allergies.length === 0 && <li className={cn(chip, "sev-not-checked")}><Icon name="unknown" size={12} />{t("chart.allergies")}: {t("risk.none_recorded")}</li>}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-10">
        <Button variant="ghost" onClick={onSend}>{t("update.action")}</Button>
        {resumeId
          ? <Link href={`/consults/${resumeId}`} className="inline-flex items-center justify-center rounded-pill bg-ink px-32 py-14 font-sans text-body font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("pc.resume")}</Link>
          : <Button size="default" disabled={starting} onClick={onStart}>{t("chart.start_consult")}</Button>}
      </div>
    </header>
  );
}
