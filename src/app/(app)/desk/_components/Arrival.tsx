"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import type { Allergy, Medication } from "@/lib/types";
import { Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { isBloodThinner } from "@/lib/risk";
import { Avatar, Skeleton } from "@/components/app/primitives";
import { CaptureDocument } from "./CaptureDocument";

/** What the desk knows about a patient who has just checked in: the scan event or the scan response. */
export interface Arrival {
  patient_id: string;
  name: string;
  age?: number | null;
  language?: string | null;
  scopes?: string[];
  grant_expires_at?: string | null;
  via?: string | null;
  device?: string | null;
}

type Safety = { allergies: Allergy[]; thinners: Medication[] } | "unavailable" | null;

const chip = "inline-flex items-center gap-4 rounded-pill border-panel px-12 py-4 font-sans text-caption font-semibold text-ink";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-8">
      <span className="w-[8.5rem] flex-none font-sans text-caption text-dim-2">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-8">{children}</div>
    </div>
  );
}

function Dash({ text }: { text: string }) {
  return <span className={cn(chip, "sev-not-checked")}><Icon name="unknown" size={12} />{text}</span>;
}

/** The card that arrives in the check in panel: who, what they shared, the safety strip and the one next step. */
export function ArrivalCard({ a, busy, onStart, onDismiss }: { a: Arrival; busy: boolean; onStart: () => void; onDismiss: () => void }) {
  const { t, lang } = useT();
  const [safety, setSafety] = useState<Safety>(null);

  useEffect(() => {
    let live = true;
    setSafety(null);
    Promise.all([
      api<Allergy[]>(`/api/patients/${a.patient_id}/allergies`),
      api<Medication[]>(`/api/patients/${a.patient_id}/medications?status=active`),
    ]).then(([al, md]) => { if (live) setSafety({ allergies: al.data, thinners: md.data.filter((m) => isBloodThinner(m.name)) }); })
      .catch(() => { if (live) setSafety("unavailable"); });
    return () => { live = false; };
  }, [a.patient_id]);

  const language = a.language ? (new Intl.DisplayNames([lang], { type: "language" }).of(a.language) ?? a.language) : null;
  const until = a.grant_expires_at ? new Date(a.grant_expires_at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }) : null;
  const via = a.via === "browser" ? t("desk.event.via_browser") : a.device ? t("desk.event.via_device", { device: a.device }) : null;

  return (
    <div className="relative" aria-live="polite">
      <button type="button" onClick={onDismiss} aria-label={t("desk.arrival.dismiss")}
        className="absolute right-0 top-0 grid h-32 w-32 place-items-center rounded-pill bg-transparent text-dim-2 transition-colors duration-hover ease-out hover:bg-surface hover:text-ink">
        <Icon name="close" size={15} />
      </button>

      <div className="arrive-in flex items-center gap-16 pr-44" style={{ ["--d" as string]: 0 }}>
        <Avatar name={a.name} seed={a.patient_id} age={a.age} size={64} />
        <div className="min-w-0">
          <h2 className="m-0 break-words font-serif text-[clamp(28px,2.6vw,38px)] font-medium leading-[1.1] tracking-disp text-ink">{a.name}</h2>
          <p className="m-0 mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 font-sans text-body-s text-dim-2">
            <span className="rounded-pill bg-mint-soft px-12 py-2 text-caption font-semibold text-pine">{t("desk.arrival.label")}</span>
            {a.age != null && <span>{t("desk.age", { age: a.age })}</span>}
            {language && <span className="rounded-pill border-hair border-rule bg-surface px-12 py-2 text-caption font-medium text-ink">{language}</span>}
            {via && <span>{via}</span>}
          </p>
        </div>
      </div>

      <div className="arrive-in mt-24 flex flex-col gap-12 rounded-lg border-hair border-rule bg-surface p-16" style={{ ["--d" as string]: 1 }}>
        <Fact label={t("desk.arrival.shared")}>
          {a.scopes?.length
            ? a.scopes.map((s) => <span key={s} className={cn(chip, "border-rule bg-ink-wash")}>{t(`desk.scope.${s}`)}</span>)
            : <Dash text={t("risk.not_asked")} />}
          {until && <span className="font-sans text-caption text-dim-2">{t("desk.arrival.until", { time: until })}</span>}
        </Fact>
        <Fact label={t("chart.allergies")}>
          {safety === null ? <Skeleton className="h-28 w-[140px] rounded-pill" /> : safety === "unavailable" ? <Dash text={t("desk.arrival.unavailable")} />
            : safety.allergies.length === 0 ? <Dash text={t("risk.none_recorded")} />
            : safety.allergies.map((x) => <span key={x.id} className={cn(chip, "sev-stop")}><Icon name="alert" size={12} />{x.substance}{x.severity === "severe" ? ` (${t("risk.severe")})` : ""}</span>)}
        </Fact>
        <Fact label={t("risk.thinners")}>
          {safety === null ? <Skeleton className="h-28 w-[110px] rounded-pill" /> : safety === "unavailable" ? <Dash text={t("desk.arrival.unavailable")} />
            : safety.thinners.length === 0 ? <Dash text={t("risk.none_recorded")} />
            : safety.thinners.map((m) => <span key={m.id} className={cn(chip, "sev-check")}>{m.name} {m.dose_text}</span>)}
        </Fact>
      </div>

      <div className="arrive-in mt-24 flex flex-wrap items-center gap-x-24 gap-y-8" style={{ ["--d" as string]: 2 }}>
        <Button size="default" disabled={busy} onClick={onStart}>{t("desk.start_consult")}</Button>
        <Link href={`/patients/${a.patient_id}`} className="rounded-xs font-sans text-body-s font-semibold text-ink underline underline-offset-4 decoration-[color-mix(in_srgb,var(--ink)_30%,transparent)] transition-colors duration-hover ease-out hover:decoration-[var(--ink)]">{t("desk.open_chart")}</Link>
        {a.scopes?.includes("write") && <CaptureDocument patientId={a.patient_id} />}
      </div>
    </div>
  );
}
