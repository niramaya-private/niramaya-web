"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { useDelayedCommit } from "@/lib/use-delayed-commit";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorNote, Mascot, Notice, PageHeader, SourceChip } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Helper, Panel, SectionLabel } from "@/components/app/primitives";

interface Source { type: string; id: string; label: string }
interface Confirm { id: string; summary: string; will_change?: string; expires_at?: string }
interface Reply { answer: string; sources: Source[]; tool_calls?: { tool: string; ok: boolean }[]; state: "answered" | "refused" | "emergency" | "confirm"; confirm?: Confirm | null }
interface Turn { role: "user" | "assistant"; text: string; reply?: Reply }

const PROMPTS = ["assistant.p1", "assistant.p2", "assistant.p3"];

export default function Assistant() {
  const { t, err, lang } = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const { schedule, pendingIds } = useDelayedCommit();
  useEffect(() => { end.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [turns, busy]);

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

  // Confirming is the one action here with consequences, so it waits behind an Undo toast: the request only goes
  // out once the offer has lapsed. Cancelling is immediate and tells the server to drop the pending action.
  const confirm = (c: Confirm) => {
    setDecided((d) => [...d, c.id]);
    schedule(c.id, {
      message: c.summary,
      run: async () => {
        try { await api(`/api/agent/confirm/${c.id}`, { method: "POST" }); setTurns((p) => [...p, { role: "assistant", text: t("assistant.done") }]); }
        catch (x) { setError(err(x)); setDecided((d) => d.filter((id) => id !== c.id)); }
      },
    });
  };
  const cancel = async (c: Confirm) => {
    setError(null);
    try { await api(`/api/agent/undo/${c.id}`, { method: "POST" }); setDecided((d) => [...d, c.id]); setTurns((p) => [...p, { role: "assistant", text: t("assistant.cancelled") }]); }
    catch (x) { setError(err(x)); }
  };
  const last = turns.at(-1)?.reply?.state;
  const mood = busy ? "thinking" : last === "emergency" || last === "refused" ? "concerned" : last === "confirm" ? "confirm" : "idle";

  return (
    <div>
      <PageHeader title={t("nav.assistant")} purpose={t("assistant.purpose")} />
      <div className="grid gap-22 lg:grid-cols-[1fr_300px]">
        <Panel className="min-h-[30rem] p-0">
          <div className="flex-1 overflow-y-auto p-22" aria-live="polite">
            {turns.length === 0 && (
              <div className="flex flex-col items-center gap-14 py-44 text-center">
                <Mascot state="idle" size={88} />
                <Helper className="max-w-[40ch]">{t("assistant.empty")}</Helper>
                <div className="flex flex-wrap justify-center gap-8">{PROMPTS.map((k) => <button key={k} onClick={() => ask(t(k))} className="rounded-pill border-panel border-ink bg-transparent px-14 py-8 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash">{t(k)}</button>)}</div>
              </div>)}
            <div className="flex flex-col gap-14">
              {turns.map((x, i) => (
                <div key={i} className={cn("reveal-in flex", x.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] rounded-panel px-18 py-14 text-body-s",
                    x.role === "user" ? "bg-ink text-bg" : x.reply?.state === "emergency" ? "sev-stop border-panel" : x.reply?.state === "refused" ? "border-panel border-dashed border-dim" : "border-hair border-rule bg-ink-wash")}>
                    {x.reply?.state === "emergency" && <p className="m-0 mb-6 font-num text-micro uppercase tracking-micro text-alert">{t("assistant.emergency")}</p>}
                    <p className="m-0 whitespace-pre-wrap leading-[1.5]">{x.text}</p>
                    {x.reply && x.reply.sources.length > 0 && <div className="mt-10 flex flex-wrap gap-6">{x.reply.sources.map((s, n) => <SourceChip key={`${n}-${s.type}${s.id}`} label={`${s.type}: ${s.label}`} />)}</div>}
                    {x.reply?.state === "refused" && <p className="m-0 mt-10"><Badge tone="draft">{t("assistant.refused")}</Badge></p>}
                    {x.reply?.confirm && (
                      <div className="mt-14 rounded-notice border-panel border-ink bg-bg p-14 text-ink">
                        <p className="m-0 font-semibold">{x.reply.confirm.summary}</p>
                        {x.reply.confirm.will_change && <p className="m-0 mt-4 text-caption text-dim-2">{x.reply.confirm.will_change}</p>}
                        {decided.includes(x.reply.confirm.id) ? (
                          <p className="m-0 mt-10"><Badge tone={pendingIds.includes(x.reply.confirm.id) ? "draft" : "confirmed"}>{pendingIds.includes(x.reply.confirm.id) ? t("assistant.pending") : t("assistant.decided")}</Badge></p>
                        ) : (
                          <div className="mt-12 flex gap-10"><Button onClick={() => confirm(x.reply!.confirm!)}>{t("assistant.confirm")}</Button><Button variant="ghost" onClick={() => cancel(x.reply!.confirm!)}>{t("common.cancel")}</Button></div>
                        )}
                      </div>)}
                  </div>
                </div>))}
            </div>
            {busy && <p role="status" className="m-0 mt-14 font-num text-micro uppercase tracking-micro text-dim">{t("assistant.thinking")}</p>}
            <div ref={end} />
          </div>
          {error && <div className="px-22 pb-12"><ErrorNote message={error} /></div>}
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-10 border-t border-rule p-14">
            <Input id="assistant-input" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} aria-label={t("assistant.input")} placeholder={t("assistant.input")} className="min-w-0 flex-1 py-10 text-body-s" />
            <Button type="submit" disabled={busy || !q.trim()}>{t("assistant.send")}</Button>
          </form>
        </Panel>
        <aside className="flex flex-col gap-14">
          <Panel className="flex-row items-center gap-14"><Mascot state={mood} size={56} /><div><SectionLabel>{t("nav.assistant")}</SectionLabel><Helper className="mt-4">{t("assistant.role")}</Helper></div></Panel>
          <Notice tone="check">{t("assistant.rules")}</Notice>
        </aside>
      </div>
    </div>
  );
}
