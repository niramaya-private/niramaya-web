"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, Button, ErrorNote, Mascot, Notice, PageHeader, SourceChip } from "@/components/ui";

interface Source { type: string; id: string; label: string }
interface Confirm { id: string; summary: string; will_change?: string; expires_at?: string }
interface Reply { answer: string; sources: Source[]; tool_calls?: { tool: string; ok: boolean }[]; state: "answered" | "refused" | "emergency" | "confirm"; confirm?: Confirm | null }
interface Turn { role: "user" | "assistant"; text: string; reply?: Reply }

const PROMPTS = ["assistant.p1", "assistant.p2", "assistant.p3"];

function Assistant() {
  const { t, err, lang } = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);

  async function ask(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null); setBusy(true); setQ("");
    const history = turns.slice(-6).map((x) => ({ role: x.role, content: x.text }));
    setTurns((p) => [...p, { role: "user", text: message }]);
    try {
      const { data } = await api<Reply>("/api/agent/chat", { body: { message, language: lang, history } });
      setTurns((p) => [...p, { role: "assistant", text: data.answer, reply: data }]);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const decide = async (c: Confirm, yes: boolean) => {
    setError(null);
    try { await api(`/api/agent/${yes ? "confirm" : "undo"}/${c.id}`, { method: "POST" }); setTurns((p) => [...p, { role: "assistant", text: t(yes ? "assistant.done" : "assistant.cancelled") }]); }
    catch (x) { setError(err(x)); }
  };
  const mood = busy ? "thinking" : turns.at(-1)?.reply?.state === "emergency" ? "concerned" : turns.at(-1)?.reply?.state === "refused" ? "concerned" : turns.at(-1)?.reply?.state === "confirm" ? "confirm" : "idle";

  return (
    <div>
      <PageHeader title={t("nav.assistant")} purpose={t("assistant.purpose")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <section className="flex min-h-[28rem] flex-col rounded-xl border border-line bg-surface">
          <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
            {turns.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <Mascot state="idle" size={80} />
                <p className="max-w-sm text-sm text-muted">{t("assistant.empty")}</p>
                <div className="flex flex-wrap justify-center gap-2">{PROMPTS.map((k) => <button key={k} onClick={() => ask(t(k))} className="press rounded-full border border-line px-3 py-1.5 text-sm hover:border-neem-600 hover:bg-neem-50">{t(k)}</button>)}</div>
              </div>)}
            {turns.map((x, i) => (
              <div key={i} className={`anim-rise flex ${x.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${x.role === "user" ? "bg-neem-600 text-white" : x.reply?.state === "emergency" ? "border border-stop bg-stop-bg" : "bg-wash"}`}>
                  <p className="whitespace-pre-wrap">{x.text}</p>
                  {x.reply && x.reply.sources.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{x.reply.sources.map((s) => <SourceChip key={`${s.type}${s.id}`} label={`${s.type}: ${s.label}`} />)}</div>}
                  {x.reply?.state === "refused" && <p className="mt-2"><Badge tone="draft">{t("assistant.refused")}</Badge></p>}
                  {x.reply?.confirm && (
                    <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-ink">
                      <p className="font-medium">{x.reply.confirm.summary}</p>
                      {x.reply.confirm.will_change && <p className="mt-1 text-muted">{x.reply.confirm.will_change}</p>}
                      <div className="mt-2 flex gap-2"><Button onClick={() => decide(x.reply!.confirm!, true)}>{t("assistant.confirm")}</Button><Button variant="ghost" onClick={() => decide(x.reply!.confirm!, false)}>{t("common.cancel")}</Button></div>
                    </div>)}
                </div>
              </div>))}
            {busy && <p role="status" className="text-sm text-muted">{t("assistant.thinking")}</p>}
            <div ref={end} />
          </div>
          {error && <div className="px-5 pb-2"><ErrorNote message={error} /></div>}
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2 border-t border-line p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} aria-label={t("assistant.input")} placeholder={t("assistant.input")} className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm focus:border-neem-600" />
            <Button type="submit" disabled={busy || !q.trim()}>{t("assistant.send")}</Button>
          </form>
        </section>
        <aside className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4"><Mascot state={mood} size={56} /><p className="text-sm text-muted">{t("assistant.role")}</p></div>
          <Notice tone="check">{t("assistant.rules")}</Notice>
        </aside>
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return <Shell roles={["doctor"]}><Assistant /></Shell>;
}
