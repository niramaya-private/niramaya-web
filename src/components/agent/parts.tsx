"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { Badge } from "@/components/ui";
import { Icon, type IconName } from "@/components/app/icons";
import { AnswerText } from "./citations";

export interface Source { n?: number; kind?: string; type: string; id?: string; label: string; url?: string | null; snippet?: string }
export interface Confirm { id: string; summary: string; will_change?: string; expires_at?: string }
export interface Step { name: string; detail?: string; done: boolean; ok?: boolean }
export interface Reply { answer: string; sources: Source[]; state: "answered" | "refused" | "emergency" | "confirm"; confirm?: Confirm | null; steps?: Step[]; notes?: string[]; provider?: string; answer_language?: string; answer_en?: string | null; spoken?: { sentences: string[]; truncated: boolean }; timings?: Record<string, number> }

/** A machine translation is a draft: say so, and let the doctor read the grounded English it came from. */
export function TranslatedNote({ english, sources = [], patientId = null }: { english: string; sources?: Source[]; patientId?: string | null }) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-center gap-8">
        <Badge tone="draft">{t("assistant.translated")}</Badge>
        <button type="button" aria-expanded={show} onClick={() => setShow((v) => !v)} className="rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-4">{show ? t("assistant.hide_english") : t("assistant.show_english")}</button>
      </div>
      {show && <AnswerText text={english} sources={sources} patientId={patientId} className="reveal-in m-0 mt-8 whitespace-pre-wrap break-words rounded-lg border-hair border-dashed border-dim px-16 py-12 font-sans text-body-s leading-normal text-dim-2" />}
    </div>
  );
}

const STEP_ICON: Record<string, IconName> = {
  kb_search: "search", case_search: "search", web_search: "search",
  patient_record: "consult", record: "consult", device_data: "consult",
  procedure_check: "shield", procedure_dry_check: "shield", interaction_check: "shield",
  draft_message: "insights", answer: "insights", plan: "clock",
};

/** The result of a step in a few words: "3 sources found" from the tool's own "-> 3 results", or nothing when it adds nothing. */
function stepResult(detail: string | undefined, t: (k: string, v?: Record<string, string | number>) => string): string | null {
  const m = detail?.match(/->\s*(\d+)\s*result/);
  if (!m) return null;
  const n = Number(m[1]);
  return n === 0 ? t("assistant.step.none") : t("assistant.step.found", { n });
}

/** What the agent is doing, as it happens: one tidy row per step, a spinner while it runs and a check when it is done. */
export function StepList({ steps, live }: { steps: Step[]; live: boolean }) {
  const { t } = useT();
  return (
    <ol className="m-0 flex list-none flex-col gap-8 p-0" aria-label={t("assistant.steps")}>
      {steps.map((s, i) => {
        const running = live && !s.done;
        const key = `agent.step.${s.name}`;
        const label = t(key) === key ? s.name.replace(/_/g, " ") : t(key);
        const result = running ? null : stepResult(s.detail, t);
        return (
          <li key={i} className="reveal-in flex items-center gap-12 font-sans text-body-s">
            <span aria-hidden className="grid h-28 w-28 flex-none place-items-center rounded-pill bg-ink-wash text-pine"><Icon name={STEP_ICON[s.name] ?? "info"} size={14} /></span>
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{label}</span>
            {result && <span className="flex-none text-caption text-dim-2">{result}</span>}
            <span aria-hidden className="grid h-20 w-20 flex-none place-items-center">
              {running
                ? <span className="block h-16 w-16 animate-spin rounded-pill border-[2px] border-pine-2 border-t-transparent motion-reduce:animate-none" />
                : s.ok === false ? <Icon name="unknown" size={14} className="text-dim-2" /> : <Icon name="check" size={15} className="text-pine-2" />}
            </span>
          </li>);
      })}
    </ol>
  );
}

