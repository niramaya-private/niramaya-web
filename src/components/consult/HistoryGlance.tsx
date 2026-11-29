"use client";
import type { HistoryGlanceData } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { Badge } from "@/components/ui";
import { SectionLabel } from "@/components/app/primitives";
import { fmtDate } from "./format";

const chip = "inline-flex max-w-full items-center gap-4 rounded-pill border-panel border-rule bg-ink-wash px-8 py-2 font-sans text-caption leading-snug text-ink";

function Block({ label, count, children }: { label: string; count?: number; children: React.ReactNode }) {
  return (
    <div className="border-t border-rule px-12 py-8 first:border-t-0">
      <div className="mb-4 flex items-baseline justify-between gap-8">
        <SectionLabel>{label}</SectionLabel>
        {count != null && count > 0 && <span className="font-num text-micro text-dim-2">{count}</span>}
      </div>
      {children}
    </div>
  );
}

/** What the record already says, as a narrow rail beside the notes. Allergies come first and are loud. Empty lists say so and never read as fine. */
export function HistoryGlance({ h }: { h: HistoryGlanceData | null }) {
  const { t, lang } = useT();
  const dash = (text?: string) => <span className="inline-flex items-center gap-4 font-sans text-caption text-dim-2"><Icon name="unknown" size={11} />{text ?? t("risk.none_recorded")}</span>;
  const abnormal = (l: HistoryGlanceData["labs"][number]) => l.flag === "high" || l.flag === "low";
  const labs = h ? [...h.labs].sort((a, b) => Number(abnormal(b)) - Number(abnormal(a))) : [];
  return (
    <section aria-label={t("lc.history")} className="flex h-full min-h-0 flex-col rounded-panel border-hair border-rule bg-surface">
      <h2 className="m-0 flex-none border-b border-rule px-12 py-12 font-disp text-h4">{t("lc.history")}</h2>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!h ? <p className="m-0 p-12 font-sans text-caption text-dim-2">{t("lc.loading_history")}</p> : (<>
          <Block label={t("chart.allergies")} count={h.allergies.length}>
            {h.allergies.length === 0 ? dash(h.allergies_known ? t("risk.none_recorded") : t("risk.not_asked"))
              : <div className="flex flex-col gap-4">{h.allergies.map((a) => <span key={a.id} className={cn(chip, "sev-stop w-full rounded-lg font-semibold")}><Icon name="alert" size={12} className="flex-none" /><span className="min-w-0 break-words">{a.substance}{a.reaction ? `, ${a.reaction}` : ""}{a.severity === "severe" ? ` (${t("risk.severe")})` : ""}</span></span>)}</div>}
          </Block>
          <Block label={t("chart.conditions")} count={h.conditions.length}>
            {h.conditions.length === 0 ? dash() : <div className="flex flex-wrap gap-4">{h.conditions.map((c) => <span key={c.id} className={chip}>{c.name}{c.status !== "active" ? ` (${c.status})` : ""}</span>)}</div>}
          </Block>
          <Block label={t("lc.current_meds")} count={h.medicines.length}>
            {h.medicines.length === 0 ? dash() : <ul className="m-0 flex list-none flex-col gap-2 p-0">{h.medicines.map((m) => <li key={m.id} className="break-words font-sans text-caption leading-snug text-ink">{m.name} <span className="font-num text-dim-2">{m.dose_text}</span></li>)}</ul>}
          </Block>
          <Block label={t("lc.last_labs")} count={h.labs.length}>
            {labs.length === 0 ? dash() : <div className="flex flex-col gap-4">{labs.map((l) => (
              <span key={l.analyte} className={cn(chip, "w-full flex-wrap rounded-lg", abnormal(l) ? "sev-check" : "")} title={fmtDate(lang, l.date)}>
                <span className="min-w-0 break-words">{l.analyte}</span> <b className="font-num">{l.value}{l.unit ? ` ${l.unit}` : ""}</b>
                {l.flag !== "normal" && l.flag !== "unknown" && <span className="font-num text-micro uppercase">{t(`chart.flag.${l.flag}`)}</span>}
                {l.state !== "confirmed" && <span className="font-num text-micro uppercase text-dim-2">{t("chart.state.draft")}</span>}
              </span>))}</div>}
          </Block>
          <Block label={t("lc.last_visit")}>
            {h.last_visit ? (<div className="flex flex-wrap items-center gap-4"><span className="font-sans text-caption">{fmtDate(lang, h.last_visit.date)}</span>{h.last_visit.diagnosis.map((d) => <span key={d} className={chip}>{d}</span>)}
              <Badge tone={h.last_visit.confirmed ? "confirmed" : "draft"}>{t(`chart.state.${h.last_visit.confirmed ? "confirmed" : "draft"}`)}</Badge></div>) : dash(t("lc.no_previous"))}
          </Block>
        </>)}
      </div>
    </section>
  );
}
