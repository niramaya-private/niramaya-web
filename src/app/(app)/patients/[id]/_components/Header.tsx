"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Allergy, Condition, Medication, PatientProfile } from "@/lib/types";
import { Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Avatar, PageHeader } from "@/components/app/primitives";
import { isBloodThinner } from "@/lib/risk";

const chip = "inline-flex h-32 items-center gap-4 rounded-pill border-hair px-12 font-sans text-caption font-semibold text-ink";

/** The one header: who, the flags that matter, and the single next step. */
export function ChartHeader({ id, p, age, allergies, meds, conditions, resumeId, canWrite, starting, onStart, onSend, tabs }: {
  id: string; p: PatientProfile; age: number | null; allergies: Allergy[]; meds: Medication[]; conditions: Condition[];
  resumeId: string | null; canWrite: boolean; starting: boolean; onStart: () => void; onSend: () => void; tabs: React.ReactNode;
}) {
  const { t, lang } = useT();
  const thinners = meds.filter((m) => isBloodThinner(m.name));
  const active = conditions.filter((c) => c.status === "active");
  const language = p.preferred_language ? (new Intl.DisplayNames([lang], { type: "language" }).of(p.preferred_language) ?? p.preferred_language) : null;
  const meta = [age !== null ? t("chart.age", { age }) : null, p.sex ? p.sex.charAt(0).toUpperCase() + p.sex.slice(1) : null, p.blood_group, language].filter(Boolean).join(" · ");
  return (
    <>
      <PageHeader
        back={{ href: "/patients", label: t("chart.back") }}
        leading={<Avatar name={p.name ?? "?"} seed={id} age={age} size={48} />}
        title={p.name ?? "?"}
        meta={meta}
        actions={<>
          <Button variant="ghost" disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={onSend}>{t("update.action")}</Button>
          <Link href={`/referrals/new?patient=${id}`} className="inline-flex h-40 items-center justify-center rounded-pill border-panel border-ink bg-transparent px-20 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("care.ref.refer")}</Link>
          {resumeId
            ? <Link href={`/consults/${resumeId}`} className="inline-flex h-40 items-center justify-center rounded-pill bg-ink px-20 font-sans text-caption font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("pc.resume")}</Link>
            : <Button disabled={starting || !canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={onStart}>{t("chart.start_consult")}</Button>}
        </>}
        tabs={tabs}
        className="mb-16"
      />
      <ul className="m-0 mb-24 flex list-none flex-wrap gap-8 p-0" aria-label={t("risk.title")}>
        {allergies.map((a) => <li key={a.id} className={cn(chip, "sev-stop")}><Icon name="alert" size={12} />{a.substance}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</li>)}
        {thinners.map((m) => <li key={m.id} className={cn(chip, "sev-check")}>{m.name}</li>)}
        {active.slice(0, 3).map((c) => <li key={c.id} className={cn(chip, "border-rule bg-ink-wash")}>{c.name}</li>)}
        {allergies.length === 0 && <li className={cn(chip, "sev-not-checked")}><Icon name="unknown" size={12} />{t("chart.allergies")}: {t("risk.none_recorded")}</li>}
      </ul>
    </>
  );
}
