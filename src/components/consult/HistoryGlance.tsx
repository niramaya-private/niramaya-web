"use client";
import { useState } from "react";
import type { HistoryGlanceData } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { Badge } from "@/components/ui";
import { SectionLabel } from "@/components/app/primitives";
import { fmtDate } from "./format";

const chip = "inline-flex items-center gap-4 rounded-pill border-panel border-rule bg-ink-wash px-10 py-2 font-sans text-caption text-ink";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] items-baseline gap-10 border-b border-rule py-8 last:border-b-0">
      <SectionLabel>{label}</SectionLabel>
      <div className="flex min-w-0 flex-wrap items-center gap-6">{children}</div>
    </div>
  );
}

/** What the record already says, so the patient does not have to carry files or remember. Empty lists say so and never read as fine. */
export function HistoryGlance({ h }: { h: HistoryGlanceData | null }) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(true);
  const none = <span className={cn(chip, "sev-not-checked")}><Icon name="unknown" size={11} />{t("risk.none_recorded")}</span>;
  return (
    <section aria-label={t("lc.history")} className="rounded-panel border-hair border-rule bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-12 rounded-panel px-18 py-12 text-left">
        <span className="font-disp text-h5">{t("lc.history")}</span>
        <span className="inline-flex items-center gap-8 font-sans text-caption text-dim-2">
          {h && !open && `${h.allergies.length} ${t("chart.allergies").toLowerCase()}, ${h.medicines.length} ${t("lc.meds_short")}`}
          <Icon name={open ? "chevronDown" : "chevronRight"} size={14} />
        </span>
      </button>
      {open && (
        <div className="px-18 pb-12">
          {!h ? <p className="m-0 pb-8 font-sans text-caption text-dim-2">{t("lc.loading_history")}</p> : (<>
            <Row label={t("chart.allergies")}>
              {h.allergies.length === 0 ? <span className={cn(chip, "sev-not-checked")}><Icon name="unknown" size={11} />{h.allergies_known ? t("risk.none_recorded") : t("risk.not_asked")}</span>
                : h.allergies.map((a) => <span key={a.id} className={cn(chip, "sev-stop")}><Icon name="alert" size={11} />{a.substance}{a.reaction ? `, ${a.reaction}` : ""}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</span>)}
            </Row>
            <Row label={t("chart.conditions")}>{h.conditions.length === 0 ? none : h.conditions.map((c) => <span key={c.id} className={chip}>{c.name}{c.status !== "active" ? ` (${c.status})` : ""}</span>)}</Row>
            <Row label={t("lc.current_meds")}>{h.medicines.length === 0 ? none : h.medicines.map((m) => <span key={m.id} className={chip}>{m.name} {m.dose_text}</span>)}</Row>
            <Row label={t("lc.last_visit")}>
              {h.last_visit ? (<><span className="font-sans text-caption">{fmtDate(lang, h.last_visit.date)}</span>{h.last_visit.diagnosis.map((d) => <span key={d} className={chip}>{d}</span>)}
                <Badge tone={h.last_visit.confirmed ? "confirmed" : "draft"}>{t(`chart.state.${h.last_visit.confirmed ? "confirmed" : "draft"}`)}</Badge></>) : <span className="font-sans text-caption text-dim-2">{t("lc.no_previous")}</span>}
            </Row>
            <Row label={t("lc.last_labs")}>
              {h.labs.length === 0 ? none : h.labs.map((l) => (
                <span key={l.analyte} className={cn(chip, l.flag === "high" || l.flag === "low" ? "sev-check" : "")} title={fmtDate(lang, l.date)}>
                  {l.analyte} <b className="font-num">{l.value}{l.unit ? ` ${l.unit}` : ""}</b>
                  {l.flag !== "normal" && l.flag !== "unknown" && <span className="font-num text-micro uppercase">{t(`chart.flag.${l.flag}`)}</span>}
                  {l.state !== "confirmed" && <span className="font-num text-micro uppercase text-dim-2">{t("chart.state.draft")}</span>}
                </span>))}
            </Row>
          </>)}
        </div>)}
    </section>
  );
}
