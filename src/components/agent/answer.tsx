"use client";
import { useMemo, useState } from "react";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { AnswerText, SourcesBlock } from "./citations";
import { StepList, TranslatedNote, type Reply, type Step } from "./parts";

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/** Defensive: an internal id or an access window is never something to read out to a doctor. */
export function cleanAnswer(text: string): string {
  return text
    .replace(/\(?\s*patient[\s_-]*id\s*[:=]?\s*[0-9a-f-]{8,}\s*\)?/gi, "")
    .replace(/\(?\s*access (?:until|expires)[^.\n)]*\)?\.?/gi, "")
    .replace(UUID, "")
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[\s,;:.-]+/, "")
    .trim();
}

function sentencesOf(text: string): string[] {
  try {
    const seg = new Intl.Segmenter(undefined, { granularity: "sentence" });
    return Array.from(seg.segment(text), (x) => x.segment);
  } catch { return text.match(/[^.!?।\n]+[.!?।\n]*\s*/g) ?? [text]; }
}

const LONG = 8; // more sentences than this: show the first part and a Show all control
const HEAD = 5;

function seconds(tm?: Record<string, number>): string | null {
  if (!tm) return null;
  const ms = typeof tm.total_ms === "number" ? tm.total_ms : typeof tm.total_s === "number" ? tm.total_s * 1000 : typeof tm.total === "number" ? tm.total * (tm.total > 200 ? 1 : 1000) : null;
  return ms == null ? null : (ms / 1000).toFixed(1);
}

/** One answer, scannable: the direct answer first, long ones folded, quiet citations, then sources and how it was made. */
export function AnswerBody({ text, reply, steps, patientId }: { text: string; reply?: Reply; steps?: Step[]; patientId: string | null }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const clean = useMemo(() => cleanAnswer(text), [text]);
  const parts = useMemo(() => sentencesOf(clean), [clean]);
  const long = parts.length > LONG;
  const shown = long && !all ? parts.slice(0, HEAD).join("").trim() : clean;
  const sources = reply?.sources ?? [];
  const notes = (reply?.notes ?? []).filter((n) => !text.includes(n.replace(/^Not checked: /, "").replace(/\.$/, "")));
  const took = seconds(reply?.timings);
  const hasHow = (steps?.length ?? 0) > 0 || notes.length > 0 || !!reply?.provider || took != null;
  return (
    <>
      <AnswerText text={shown} sources={sources} patientId={patientId} className="m-0 max-w-[68ch] whitespace-pre-wrap break-words leading-relaxed" />
      {long && <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="mt-8 rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-4">{all ? t("assistant.show_less") : t("assistant.show_all", { n: parts.length })}</button>}
      {reply?.answer_en && <TranslatedNote english={cleanAnswer(reply.answer_en)} sources={sources} patientId={patientId} />}
      {reply && <SourcesBlock sources={sources} patientId={patientId} />}
      {hasHow && (
        <details className="group mt-12">
          <summary className="inline-flex cursor-pointer list-none items-center gap-8 rounded-xs font-sans text-caption font-medium text-dim-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            {t("assistant.how")}<Icon name="chevronDown" size={12} className="transition-transform duration-hover group-open:rotate-180" />
          </summary>
          <div className="mt-8 flex flex-col gap-8">
            {steps && steps.length > 0 && <StepList steps={steps} live={false} />}
            {notes.map((n, k) => <p key={k} className="m-0 font-sans text-caption text-dim-2">{n}</p>)}
            {reply?.provider && <p className="m-0 font-sans text-caption text-dim-2">{t("assistant.provider", { name: reply.provider })}</p>}
            {took != null && <p className="m-0 font-sans text-caption text-dim-2">{t("assistant.took", { n: took })}</p>}
          </div>
        </details>)}
    </>
  );
}

/** While the answer is being made: one quiet line that names the step that is running. */
export function ThinkingLine({ steps }: { steps: Step[] }) {
  const { t } = useT();
  const cur = steps.at(-1);
  const key = cur ? `agent.step.${cur.name}` : "";
  const label = cur && t(key) !== key ? t(key) : cur ? cur.name.replace(/_/g, " ") : t("agent.step.plan");
  const showStep = !cur || cur.name !== "thinking";
  return (
    <div role="status" className="mt-16 inline-flex items-center gap-12 font-sans text-body-s text-dim-2">
      <span aria-hidden className="block h-16 w-16 flex-none animate-spin rounded-pill border-[2px] border-pine-2 border-t-transparent motion-reduce:animate-none" />
      <span className="font-medium text-ink">{t("agent.step.thinking")}</span>
      {showStep && <span>{label}</span>}
      {steps.length > 1 && <span className="text-caption">{t("assistant.step_n", { n: steps.length })}</span>}
    </div>
  );
}
