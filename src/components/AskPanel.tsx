"use client";
import { useRef, useState } from "react";
import { postSse } from "@/lib/sse";
import { LANGUAGES, useT } from "@/i18n";
import { Badge, Button, Card, ErrorNote, SourceChip } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Helper, SectionLabel } from "@/components/app/primitives";

interface Sentence { text: string; cites: string[] }
interface Cite { source_type: string; source_id: string; text: string }
type Outcome = null | { kind: "done" | "refusal" | "emergency" | "error"; message?: string; trimmed?: boolean; disclaimer?: string; engine?: string };

/** Ask about this patient. Every sentence cites the record line it came from, or the answer is a refusal. */
export function AskPanel({ patientId }: { patientId: string }) {
  const { t, err, lang } = useT();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [sentences, setSentences] = useState<Sentence[]>([]);
  const [cites, setCites] = useState<Record<string, Cite>>({});
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true); setError(null); setSteps([]); setSentences([]); setCites({}); setOutcome(null);
    const got: Sentence[] = [];
    try {
      for await (const ev of postSse(`/api/patients/${patientId}/ask`, { question: q, language: lang in LANGUAGES ? lang : "en" }, ctl.signal)) {
        if (ev.type === "step") setSteps((s) => [...s, String(ev.name)]);
        else if (ev.type === "sentence") { got.push({ text: String(ev.text), cites: ev.cites as string[] }); setSentences([...got]); }
        else if (ev.type === "citations") setCites(ev.items as Record<string, Cite>);
        else if (ev.type === "done") setOutcome({ kind: "done", trimmed: Boolean(ev.trimmed), disclaimer: String(ev.disclaimer ?? ""), engine: String(ev.engine ?? "") });
        else if (["refusal", "emergency", "error"].includes(ev.type)) {
          setSentences([]); setCites({}); // a refusal or an error withdraws any partial answer
          setOutcome({ kind: ev.type as "refusal" | "emergency" | "error", message: String(ev.message ?? ""), disclaimer: String(ev.disclaimer ?? "") });
        }
      }
    } catch (x) { if (!ctl.signal.aborted) { setSentences([]); setError(err(x)); } } finally { setBusy(false); }
  }

  const order: string[] = [];
  sentences.forEach((s) => s.cites.forEach((c) => { if (!order.includes(c)) order.push(c); }));
  const n = (id: string) => order.indexOf(id) + 1;

  return (
    <Card title={t("ask.title")}>
      <Helper className="mb-14">{t("ask.help")}</Helper>
      <form onSubmit={ask} className="flex gap-10">
        <Input className="min-w-0 flex-1 py-10 text-body-s" value={q} maxLength={500} onChange={(e) => setQ(e.target.value)}
          placeholder={t("ask.placeholder")} aria-label={t("ask.placeholder")} />
        <Button type="submit" disabled={busy || q.trim().length < 2}>{busy ? t("ask.thinking") : t("ask.send")}</Button>
      </form>
      {error && <div className="mt-14"><ErrorNote message={error} /></div>}
      {busy && <p className="m-0 mt-10 font-num text-micro uppercase tracking-micro text-dim" aria-live="polite">{steps.map((s) => t(`ask.step.${s}`)).join(" > ")}</p>}
      {outcome?.kind === "emergency" && (
        <div role="alert" className="sev-stop mt-18 rounded-notice border-panel p-18"><p className="m-0 font-disp text-h3 leading-[1.1] tracking-disp text-alert">{t("ask.emergency")}</p><p className="m-0 mt-6 text-body-s">{outcome.message}</p></div>)}
      {outcome?.kind === "refusal" && (
        <div role="status" className="mt-18 rounded-notice border-panel border-dashed border-dim p-18"><p className="m-0 text-body-s font-semibold">{t("ask.refusal")}</p><p className="m-0 mt-4 text-body-s text-dim-2">{outcome.message}</p></div>)}
      {outcome?.kind === "error" && <div className="mt-18"><ErrorNote message={outcome.message || t("error.generic")} /></div>}
      {sentences.length > 0 && (
        <div className="mt-18 flex flex-col gap-8">
          {sentences.map((s, i) => (
            <p key={i} className="m-0 text-body leading-[1.5]">{s.text} {s.cites.map((c) => <sup key={c} className="ml-2 rounded-xs bg-ink px-4 font-num text-[10px] text-bg">{n(c)}</sup>)}</p>))}
          {outcome?.kind === "done" && (
            <div className="mt-10 border-t border-rule pt-14">
              <p className="m-0 mb-8 flex items-center gap-8"><SectionLabel>{t("ask.sources")}</SectionLabel> <Badge>{outcome.engine}</Badge></p>
              <ol className="m-0 flex list-none flex-col gap-6 p-0">{order.map((c) => cites[c] && <li key={c} className="flex flex-wrap items-baseline gap-8 text-caption text-dim-2"><span className="font-num">{n(c)}.</span><SourceChip label={cites[c].source_type} /> {cites[c].text}</li>)}</ol>
              {outcome.trimmed && <p className="m-0 mt-10 text-caption font-semibold">{t("ask.trimmed")}</p>}
              <Helper className="mt-10">{outcome.disclaimer}</Helper>
            </div>)}
        </div>)}
    </Card>
  );
}
