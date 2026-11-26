"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { postSse } from "@/lib/sse";
import { useT } from "@/i18n";
import { useDelayedCommit } from "@/lib/use-delayed-commit";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorNote, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { Nirmaya, type NirmayaState } from "@/components/mascot/Nirmaya";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { Helper, Panel, SectionLabel } from "@/components/app/primitives";

interface Source { n?: number; kind?: string; type: string; id?: string; label: string; url?: string | null }
interface Confirm { id: string; summary: string; will_change?: string; expires_at?: string }
interface Step { name: string; detail?: string; done: boolean; ok?: boolean }
interface Reply { answer: string; sources: Source[]; state: "answered" | "refused" | "emergency" | "confirm"; confirm?: Confirm | null; steps?: Step[]; notes?: string[]; provider?: string }
interface Turn { role: "user" | "assistant"; text: string; reply?: Reply; steps?: Step[] }

const PROMPTS = ["assistant.p1", "assistant.p2", "assistant.p3"];

/** Source kinds: a record line, a safety rule, the doctor's own rules, the doctor's earlier cases and the open web. */
const KIND: Record<string, { key: string; cls: string }> = {
  record: { key: "assistant.src.record", cls: "border-ink bg-transparent text-ink" },
  safety: { key: "assistant.src.safety", cls: "border-ink bg-bucket-fixed text-ink" },
  kb: { key: "assistant.src.kb", cls: "border-ink bg-bucket-savings text-ink" },
  case: { key: "assistant.src.case", cls: "border-ink bg-bucket-invest text-ink" },
  web: { key: "assistant.src.web", cls: "border-dashed border-dim bg-transparent text-ink" },
};
const kindOf = (type: string) => KIND[type] ?? KIND[type === "knowledge" ? "kb" : type === "rule" ? "safety" : "record"];

function SourceBadge({ s }: { s: Source }) {
  const { t } = useT();
  const kind = s.kind ?? s.type;
  const k = kindOf(kind);
  const body = (
    <span className={cn("inline-flex max-w-full items-center gap-6 rounded-pill border-panel px-10 py-2 font-sans text-caption", k.cls)}>
      <span className="font-num text-micro uppercase tracking-micro">{t(k.key)}</span>
      <span className="truncate">{s.label}</span>
      {kind === "web" && <span className="whitespace-nowrap font-num text-micro uppercase tracking-micro text-dim-2">{t("assistant.external")}</span>}
    </span>
  );
  return kind === "web" && s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="no-underline">{body}</a> : body;
}

function StepList({ steps, live }: { steps: Step[]; live: boolean }) {
  const { t } = useT();
  return (
    <ol className="m-0 flex list-none flex-col gap-6 p-0" aria-label={t("assistant.steps")}>
      {steps.map((s, i) => {
        const running = live && !s.done;
        const label = t(`agent.step.${s.name}`);
        return (
          <li key={i} className="reveal-in flex items-start gap-10 font-sans text-caption">
            <span aria-hidden className="mt-2 grid h-16 w-16 flex-none place-items-center">
              {running
                ? <span className="block h-14 w-14 animate-spin rounded-pill border-[2px] border-ink border-t-transparent motion-reduce:animate-none" />
                : s.ok === false ? <Icon name="unknown" size={14} /> : <Icon name="check" size={14} />}
            </span>
            <span className="min-w-0"><span className="font-semibold text-ink">{label === `agent.step.${s.name}` ? s.name.replace(/_/g, " ") : label}</span>
              {s.detail && <span className="block break-words text-dim-2">{s.detail}</span>}</span>
          </li>);
      })}
    </ol>
  );
}

function Assistant() {
  const { t, err, lang } = useT();
  const { showToast } = useToast();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const patient = sp.get("patient");
  const consult = sp.get("consult");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [web, setWeb] = useState(false);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Step[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [errored, setErrored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const { schedule, pendingIds } = useDelayedCommit();
  useEffect(() => { end.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }); }, [turns, live]);
  useEffect(() => () => abort.current?.abort(), []);

  // The desk's Ask bar opens this page with ?q=...&auto=1: send that question once, then drop it from the address so a reload does not send it again.
  const autoSent = useRef(false);
  useEffect(() => {
    const text = sp.get("q");
    if (!text || sp.get("auto") !== "1") return;
    const id = setTimeout(() => {
      if (autoSent.current) return;
      autoSent.current = true;
      const rest = new URLSearchParams(sp.toString()); rest.delete("q"); rest.delete("auto");
      router.replace(rest.toString() ? `${path}?${rest}` : path, { scroll: false });
      void ask(text);
    }, 0);
    return () => clearTimeout(id);
    // Runs for the address the page was opened with; `ask` is read at fire time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dropContext = (k: "patient" | "consult") => {
    const n = new URLSearchParams(sp.toString()); n.delete(k);
    router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false });
  };

  async function ask(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null); setErrored(false); setBusy(true); setQ(""); setLive([]); setSpeaking(false);
    const history = turns.slice(-6).map((x) => ({ role: x.role, content: x.text }));
    setTurns((p) => [...p, { role: "user", text: message }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const body = { message, language: lang, history, web, ...(patient ? { patient_id: patient } : {}), ...(consult ? { consult_id: consult } : {}) };
    const steps: Step[] = [];
    let reply: Reply | null = null;
    let providerLine: string | undefined;
    try {
      try {
        for await (const ev of postSse("/api/agent/run", body, ctl.signal)) {
          if (ev.type === "step") {
            if (ev.name === "provider") { providerLine = ev.detail ? String(ev.detail) : undefined; continue; } // which path ran: shown as one quiet line
            steps.forEach((s) => { s.done = true; });
            steps.push({ name: String(ev.name), detail: ev.detail ? String(ev.detail) : undefined, done: false, ok: ev.ok !== false });
            setLive(steps.map((s) => ({ ...s })));
          } else if (ev.type === "answer") {
            reply = ev as unknown as Reply;
          } else if (ev.type === "error") {
            throw new ApiError(String(ev.code ?? "UNKNOWN"), String(ev.message ?? ""), 500);
          }
        }
      } catch (x) {
        // The streaming route may be missing or unreachable on an older server: fall back to the plain chat route.
        if (ctl.signal.aborted) return;
        const missing = x instanceof ApiError && (x.status === 404 || x.status === 405 || x.status === 501 || x.code === "NETWORK_ERROR" || x.status >= 500);
        if (!missing || reply) throw x;
      }
      if (!reply) {
        const { data } = await api<Reply>("/api/agent/chat", { body: { message, language: lang, history } });
        reply = data;
      }
      steps.forEach((s) => { s.done = true; });
      const r = reply;
      setTurns((p) => [...p, { role: "assistant", text: r.answer, reply: { ...r, sources: r.sources ?? [], provider: providerLine ?? r.provider }, steps: steps.length ? steps : r.steps?.map((s) => ({ ...s, done: true })) }]);
      setSpeaking(true);
      setTimeout(() => setSpeaking(false), 2600);
    } catch (x) { if (!ctl.signal.aborted) { setError(err(x)); setErrored(true); } }
    finally { setBusy(false); setLive([]); }
  }

  // Confirming is the one action here with consequences, so it waits behind an Undo toast.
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
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); showToast(t("assistant.copied"), "success"); } catch { showToast(t("error.generic"), "error"); }
  };

  const last = turns.at(-1)?.reply?.state;
  const running = live.at(-1);
  const mood: NirmayaState = busy
    ? (running && running.name !== "thinking" && running.name !== "plan" ? "working" : "thinking")
    : errored ? "error" : last === "emergency" || last === "refused" ? "concerned" : speaking ? "speaking" : "idle";

  return (
    <div>
      <PageHeader title={t("nav.assistant")} purpose={t("assistant.purpose")} />
      <div className="grid gap-22 lg:grid-cols-[1fr_300px]">
        <Panel className="min-h-[30rem] p-0">
          <div className="flex-1 overflow-y-auto p-22 max-sm:p-14" aria-live="polite">
            {turns.length === 0 && !busy && (
              <div className="flex flex-col items-center gap-14 py-30 text-center">
                <Nirmaya state="idle" size={120} />
                <Helper className="max-w-[44ch]">{t("assistant.empty")}</Helper>
                <div className="flex flex-wrap justify-center gap-8">{PROMPTS.map((k) => <button key={k} type="button" onClick={() => ask(t(k))} className="rounded-pill border-panel border-ink bg-transparent px-14 py-8 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash max-sm:min-h-44">{t(k)}</button>)}</div>
              </div>)}
            <div className="flex flex-col gap-14">
              {turns.map((x, i) => (
                <div key={i} className={cn("flex", x.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("min-w-0 max-w-[88%] rounded-panel px-18 py-14 text-body-s max-sm:max-w-full",
                    x.role === "user" ? "bg-ink text-bg" : x.reply?.state === "emergency" ? "sev-stop border-panel" : x.reply?.state === "refused" ? "border-panel border-dashed border-dim" : "border-hair border-rule bg-ink-wash")}>
                    {x.reply?.state === "emergency" && <p role="alert" className="m-0 mb-6 font-num text-micro uppercase tracking-micro text-alert">{t("assistant.emergency")}</p>}
                    {x.reply?.state === "refused" && <p className="m-0 mb-6"><Badge tone="draft">{t("assistant.refused")}</Badge></p>}
                    <p className="m-0 whitespace-pre-wrap break-words leading-[1.5]">{x.text}</p>
                    {x.steps && x.steps.length > 0 && (
                      <details className="mt-10"><summary className="cursor-pointer font-sans text-caption text-dim-2">{t("assistant.steps_n", { n: x.steps.length })}</summary><div className="mt-8"><StepList steps={x.steps} live={false} /></div></details>)}
                    {x.reply && x.reply.sources.length > 0 && <div className="mt-10 flex flex-wrap gap-6">{x.reply.sources.filter((s, n, all) => all.findIndex((o) => (o.kind ?? o.type) === (s.kind ?? s.type) && o.label === s.label && (o.url ?? "") === (s.url ?? "")) === n).map((s, n) => <SourceBadge key={`${n}-${s.type}${s.id ?? ""}`} s={s} />)}</div>}
                    {x.reply?.notes?.filter((n) => !x.text.includes(n.replace(/^Not checked: /, "").replace(/\.$/, ""))).map((n, k) => <Helper key={k} className="mt-6">{n}</Helper>)}
                    {x.reply?.provider && <p className="m-0 mt-6 font-sans text-micro text-dim-2">{t("assistant.provider", { name: x.reply.provider })}</p>}
                    {x.reply?.sources.some((s) => (s.kind ?? s.type) === "web") && <Helper className="mt-6">{t("assistant.web_note")}</Helper>}
                    {x.role === "assistant" && x.reply && <button type="button" onClick={() => copy(x.text)} className="mt-10 rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("common.copy")}</button>}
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
            {busy && (
              <div role="status" className="mt-14 rounded-panel border-hair border-rule p-14">
                {live.length === 0 ? <p className="m-0 font-num text-micro uppercase tracking-micro text-dim">{t("assistant.thinking")}</p> : <StepList steps={live} live />}
              </div>)}
            <div ref={end} />
          </div>
          {error && <div className="px-22 pb-12"><ErrorNote message={error} /></div>}
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-10 border-t border-rule p-14">
            <Input id="assistant-input" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} aria-label={t("assistant.input")} placeholder={t("assistant.input")} className="min-w-0 flex-1 py-10 text-body-s" />
            <Button type="submit" disabled={busy || !q.trim()}>{t("assistant.send")}</Button>
          </form>
        </Panel>
        <aside className="flex flex-col gap-14">
          <Panel className="flex-row items-center gap-14"><Nirmaya state={mood} size={88} /><div><SectionLabel>{t("nav.assistant")}</SectionLabel><Helper className="mt-4">{t("assistant.role")}</Helper></div></Panel>
          <Panel>
            <SectionLabel>{t("assistant.context")}</SectionLabel>
            <div className="mt-8 flex flex-wrap gap-8">
              {!patient && !consult && <span className="font-sans text-caption text-dim-2">{t("assistant.context_none")}</span>}
              {patient && <ContextChip label={t("assistant.ctx.patient")} onClear={() => dropContext("patient")} href={`/patients/${patient}`} />}
              {consult && <ContextChip label={t("assistant.ctx.consult")} onClear={() => dropContext("consult")} href={`/consults/${consult}`} />}
            </div>
            <label className="mt-14 flex items-start gap-10 font-sans text-body-s text-ink">
              <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} className="mt-2 h-18 w-18 accent-[var(--ink)]" />
              <span>{t("assistant.web")}<span className="block text-caption text-dim-2">{t("assistant.web_help")}</span></span>
            </label>
          </Panel>
          <div role="note" className="rounded-notice border-panel p-14 pr-18 text-caption leading-[1.45] sev-check">{t("assistant.rules")}</div>
        </aside>
      </div>
    </div>
  );
}

function ContextChip({ label, onClear, href }: { label: string; onClear: () => void; href: string }) {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-6 rounded-pill border-panel border-ink py-2 pl-12 pr-4 font-sans text-caption font-semibold">
      <Link href={href} className="text-ink no-underline">{label}</Link>
      <button type="button" onClick={onClear} aria-label={t("assistant.ctx.remove", { name: label })} className="tap grid h-22 w-22 place-items-center rounded-pill bg-transparent text-ink hover:bg-ink-wash"><Icon name="close" size={11} /></button>
    </span>
  );
}

export default function AssistantPage() { return <Suspense fallback={null}><Assistant /></Suspense>; }
