"use client";
import { useRef, useState } from "react";
import { postSse } from "@/lib/sse";
import { LANGUAGES, useT } from "@/i18n";
import { Badge, Button, Card, ErrorNote } from "@/components/ui";

interface Sentence { text: string; cites: string[] }
interface Cite { source_type: string; source_id: string; text: string }
type Outcome = null | { kind: "done" | "refusal" | "emergency" | "error"; message?: string; trimmed?: boolean; disclaimer?: string; engine?: string };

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
      <p className="mb-3 text-xs text-muted">{t("ask.help")}</p>
      <form onSubmit={ask} className="flex gap-2">
        <input className="h-10 flex-1 rounded-lg border border-line bg-surface px-3 text-sm" value={q} maxLength={500} onChange={(e) => setQ(e.target.value)}
          placeholder={t("ask.placeholder")} aria-label={t("ask.placeholder")} />
        <Button type="submit" disabled={busy || q.trim().length < 2}>{busy ? t("ask.thinking") : t("ask.send")}</Button>
      </form>
      {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      {busy && <p className="mt-2 text-xs text-muted" aria-live="polite">{steps.map((s) => t(`ask.step.${s}`)).join(" > ")}</p>}
      {outcome?.kind === "emergency" && (
        <div role="alert" className="mt-4 rounded-xl border-2 border-danger bg-danger-bg p-4 text-danger"><p className="font-semibold">{t("ask.emergency")}</p><p className="mt-1 text-sm">{outcome.message}</p></div>)}
      {outcome?.kind === "refusal" && (
        <div role="status" className="mt-4 rounded-xl border border-line bg-neem-50 p-4"><p className="font-medium">{t("ask.refusal")}</p><p className="mt-1 text-sm">{outcome.message}</p></div>)}
      {outcome?.kind === "error" && <div className="mt-4"><ErrorNote message={outcome.message || t("error.generic")} /></div>}
      {sentences.length > 0 && (
        <div className="mt-4 space-y-2" data-testid="answer">
          {sentences.map((s, i) => (
            <p key={i} className="text-sm">{s.text} {s.cites.map((c) => <sup key={c} className="ml-0.5 rounded bg-neem-100 px-1 text-xs text-neem-900">{n(c)}</sup>)}</p>))}
          {outcome?.kind === "done" && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 text-xs font-medium text-muted">{t("ask.sources")} <Badge>{outcome.engine}</Badge></p>
              <ol className="space-y-1 text-xs text-muted">{order.map((c) => cites[c] && <li key={c}>{n(c)}. <Badge>{cites[c].source_type}</Badge> {cites[c].text}</li>)}</ol>
              {outcome.trimmed && <p className="mt-2 text-xs text-draft">{t("ask.trimmed")}</p>}
              <p className="mt-2 text-xs text-muted">{outcome.disclaimer}</p>
            </div>)}
        </div>)}
    </Card>
  );
}
