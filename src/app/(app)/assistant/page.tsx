"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { postSse } from "@/lib/sse";
import { useT } from "@/i18n";
import { useDelayedCommit } from "@/lib/use-delayed-commit";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorNote } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { Nirmaya, type NirmayaState } from "@/components/mascot/Nirmaya";
import { Icon, type IconName } from "@/components/app/icons";
import { Helper, PageShell } from "@/components/app/primitives";
import { AssistantBar } from "./_components/AssistantBar";
import { dictationProblemKey, useDictation } from "@/lib/use-dictation";
import { languageOfText, REPLY_LANGUAGES } from "@/lib/script-lang";
import { useSpeech, warmSpeech } from "@/lib/use-speech";
import { mark } from "@/lib/voice/marks";
import { Switch } from "@/components/app/Switch";
import { HistoryPanel, type Conv } from "./_components/History";

import { StepList, TranslatedNote, type Confirm, type Reply, type Source, type Step } from "@/components/agent/parts";
import { AnswerText, SourcesRow } from "@/components/agent/citations";
import { ListenButton, SpeechNotice, VoiceNotice } from "@/components/agent/Listen";

interface Turn { role: "user" | "assistant"; text: string; reply?: Reply; steps?: Step[] }

const CHIPS = [
  { key: "assistant.chip.brief", text: "assistant.chip.brief.text", run: true },
  { key: "assistant.chip.procedure", text: "assistant.chip.procedure.text", run: false },
  { key: "assistant.chip.rules", text: "assistant.chip.rules.text", run: false },
  { key: "assistant.chip.interaction", text: "assistant.chip.interaction.text", run: false },
  { key: "assistant.chip.today", text: "assistant.chip.today.text", run: true },
] as const;

function Assistant() {
  const { t, err, lang } = useT();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const patient = sp.get("patient");
  const consult = sp.get("consult");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [web, setWeb] = useState(false);
  // Read aloud is remembered. Typed questions follow it; a question asked by voice is always answered by voice.
  const [aloud, setAloudState] = useState(false);
  useEffect(() => { try { setAloudState(localStorage.getItem("niramaya.aloud") === "1"); } catch { /* storage unavailable: stays off */ } }, []);
  const setAloud = (v: boolean) => { setAloudState(v); try { localStorage.setItem("niramaya.aloud", v ? "1" : "0"); } catch { /* not remembered */ } };
  const [replyLang, setReplyLang] = useState("auto");
  const [simulated, setSimulated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [recent, setRecent] = useState<Conv[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const historyBtn = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Step[]>([]);
  const [errored, setErrored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const { schedule, pendingIds } = useDelayedCommit();
  const speech = useSpeech();
  const voice = useDictation({
    lang: replyLang,
    // Stop sends what was heard at once, in the language it was heard in. A simulated transcript is shown, never sent on its own.
    onHeard: (h) => {
      setQ(h.text); setSimulated(h.simulated); setNotice(null);
      if (!h.simulated && h.text.trim()) void ask(h.text, h.language?.slice(0, 2), true);
    },
    onProblem: (code) => setNotice(t(dictationProblemKey(code))),
  });
  useEffect(() => { end.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }); }, [turns, live]);
  useEffect(() => () => { abort.current?.abort(); }, []);
  const loadHistory = useCallback(() => { api<Conv[]>("/api/agent/conversations").then((r) => setRecent(r.data.filter((c) => c.preview))).catch(() => setRecent([])); }, []);
  useEffect(loadHistory, [loadHistory]);
  // A new chat appears in the history once its answer is in.
  useEffect(() => { if (!busy && turns.length > 0) loadHistory(); }, [busy, turns.length, loadHistory]);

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
  const type = (v: string) => { setQ(v); setSimulated(false); };
  useEffect(() => { warmSpeech(); }, []);
  const mic = () => { setNotice(null); voice.clearFailed(); speech.stop(); if (voice.status === "listening") voice.pause(); else if (voice.status === "paused") voice.resume(); else void voice.start(); };
  const reset = () => {
    abort.current?.abort(); voice.cancel(); speech.stop();
    setTurns([]); setActiveId(null); setQ(""); setError(null); setNotice(null); setLive([]); setBusy(false); setSimulated(false);
    requestAnimationFrame(() => field.current?.focus());
  };
  const removeChat = (c: Conv) => schedule(c.id, {
    message: t("assistant.history.deleted"),
    run: async () => { try { await api(`/api/agent/conversations/${c.id}`, { method: "DELETE" }); } catch (x) { setNotice(err(x)); } loadHistory(); },
  });
  const reopen = (c: Conv) => { setActiveId(c.id); setTurns(c.messages.filter((m) => m.role === "user" || m.role === "assistant").map((m) => ({ role: m.role as "user" | "assistant", text: m.content, ...(m.role === "assistant" ? { reply: { answer: m.content, sources: m.sources ?? [], state: "answered" as const } } : {}) }))); };
  const chip = (c: (typeof CHIPS)[number]) => {
    if (c.run) { void ask(t(c.text)); return; }
    setQ(t(c.text));
    requestAnimationFrame(() => { const el = field.current; if (el) { el.focus(); const blank = el.value.indexOf("..."); if (blank >= 0) el.setSelectionRange(blank, blank + 3); else el.setSelectionRange(el.value.length, el.value.length); } }); // a template with a blank selects it, so typing fills it in
  };

  async function ask(text: string, heard?: string, byVoice = false) {
    const message = text.trim();
    if (!message || busy) return;
    setError(null); setNotice(null); setErrored(false); setBusy(true); setQ(""); setSimulated(false); setLive([]); speech.stop();
    const history = turns.slice(-6).map((x) => ({ role: x.role, content: x.text }));
    setTurns((p) => [...p, { role: "user", text: message }]);
    const ctl = new AbortController();
    abort.current = ctl;
    // The answer follows the chosen language; on Auto it follows the language the question was heard or written in.
    const answerLang = replyLang !== "auto" ? replyLang : heard && REPLY_LANGUAGES.includes(heard as (typeof REPLY_LANGUAGES)[number]) ? heard : languageOfText(message);
    const body = { message, language: answerLang, history, web, ...(patient ? { patient_id: patient } : {}), ...(consult ? { consult_id: consult } : {}) };
    const steps: Step[] = [];
    let reply: Reply | null = null;
    let providerLine: string | undefined;
    let spoken: Reply["spoken"];
    try {
      try {
        if (byVoice) mark("run_sent");
        for await (const ev of postSse(byVoice ? "/api/agent/run/voice" : "/api/agent/run", body, ctl.signal)) {
          if (ev.type === "spoken") { spoken = { sentences: (ev.sentences as string[]) ?? [], truncated: !!ev.truncated }; if (byVoice) mark("spoken"); continue; }
          if (ev.type === "step") {
            if (byVoice) mark("first_step");
            if (ev.name === "provider") { providerLine = ev.detail ? String(ev.detail) : undefined; continue; } // which path ran: shown as one quiet line
            steps.forEach((s) => { s.done = true; });
            steps.push({ name: String(ev.name), detail: ev.detail ? String(ev.detail) : undefined, done: false, ok: ev.ok !== false });
            setLive(steps.map((s) => ({ ...s })));
          } else if (ev.type === "answer") {
            reply = ev as unknown as Reply;
            if (byVoice) mark("answer");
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
        const { data } = await api<Reply>("/api/agent/chat", { body: { message, language: answerLang, history } });
        reply = data;
      }
      steps.forEach((s) => { s.done = true; });
      const r = reply;
      setTurns((p) => [...p, { role: "assistant", text: r.answer, reply: { ...r, sources: r.sources ?? [], provider: providerLine ?? r.provider }, steps: steps.length ? steps : r.steps?.map((s) => ({ ...s, done: true })) }]);
      // Voice in means voice out; typed questions follow the Read answers aloud switch. Every answer can also be played with Listen.
      // A spoken question gets the short spoken version (the full answer and sources stay on screen); Read answers aloud reads it all.
      if (aloud || byVoice) void speech.speak(r.answer, answerLang, `turn-${turns.length + 1}`, byVoice ? spoken?.sentences : undefined);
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
  const mood: NirmayaState = voice.status === "listening" || voice.status === "paused" ? "listening"
    : voice.status === "transcribing" ? "thinking"
    : busy ? (running && running.name !== "thinking" && running.name !== "plan" ? "working" : "thinking")
    : errored ? "error" : last === "emergency" || last === "refused" ? "concerned" : speech.speaking ? "speaking" : "idle";

  // "Dr. Om Rajpal" becomes "Dr. Om"; a plain name becomes its first word.
  const words = (user?.name ?? "").trim().split(/\s+/).filter(Boolean);
  const named = words.slice(0, /^dr\.?$/i.test(words[0] ?? "") ? 2 : 1).join(" ");
  const bar = (className?: string) => (
    <AssistantBar value={q} onChange={type} onSend={() => void ask(q)} busy={busy} voice={voice.status} onMic={mic} onStop={voice.stop} onCancel={voice.cancel} meter={voice.meter} partial={voice.partial}
      replyLang={replyLang} onReplyLang={setReplyLang} simulated={simulated} inputRef={field} className={className} />
  );
  const options = (
    <div className="flex flex-wrap items-center justify-center gap-x-24 gap-y-8 font-sans text-caption text-dim-2">
      <Switch checked={web} onChange={setWeb} label={t("assistant.web")} />
      <Switch checked={aloud} onChange={(v) => { setAloud(v); if (!v) speech.stop(); }} label={t("assistant.aloud")} hint={t("assistant.aloud_note")} />
      {speech.speaking && <button type="button" onClick={speech.stop} className="inline-flex items-center gap-8 rounded-pill border-hair border-line bg-surface px-12 py-4 font-semibold text-ink hover:bg-ink-wash"><Icon name="stop" size={12} />{t("assistant.aloud_stop")}</button>}
    </div>
  );
  const context = (patient || consult) && (
    <div className="flex flex-wrap items-center justify-center gap-8">
      {patient && <ContextChip label={t("assistant.ctx.patient")} onClear={() => dropContext("patient")} href={`/patients/${patient}`} />}
      {consult && <ContextChip label={t("assistant.ctx.consult")} onClear={() => dropContext("consult")} href={`/consults/${consult}`} />}
    </div>
  );
  const calm = (notice || speech.failure) && <div className="flex flex-col items-stretch gap-8">{notice && <VoiceNotice notice={notice} onRetry={voice.failed ? () => { setNotice(null); voice.retry(); } : null} className="rounded-lg border-hair border-rule bg-surface px-16 py-8" />}<SpeechNotice failure={speech.failure} retry={speech.retry} dismiss={speech.dismiss} /></div>;

  const inChat = turns.length > 0 || busy;
  const visibleHistory = recent.filter((c) => !pendingIds.includes(c.id));
  const topBar = (
    <div className={cn("mx-auto mb-24 flex w-full items-center justify-between gap-16", inChat && "max-w-prose")}>
      <button ref={historyBtn} type="button" onClick={() => setHistoryOpen(true)}
        className="inline-flex items-center gap-8 rounded-pill border-hair border-line bg-surface h-40 px-16 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash">
        <Icon name="clock" size={14} />{t("assistant.history")}
        {visibleHistory.length > 0 && <span className="rounded-pill bg-ink-wash px-8 text-caption font-medium text-dim-2">{visibleHistory.length}</span>}
      </button>
      {inChat && <Button variant="ghost" onClick={reset}><Icon name="plus" size={14} />{t("assistant.new")}</Button>}
    </div>
  );
  const historyPanel = <HistoryPanel open={historyOpen} onClose={() => setHistoryOpen(false)} items={visibleHistory} activeId={activeId} onOpen={reopen} onDelete={removeChat} onNew={reset} triggerRef={historyBtn} />;

  if (!inChat) {
    return (
      <PageShell width="reading" dock={false}>
      {topBar}
      <div className="mx-auto flex min-h-[calc(100vh-320px)] w-full max-w-prose flex-col items-center justify-center text-center">
        <Nirmaya state={mood} size={168} level={speech.speaking ? speech.level : undefined} />
        <h1 className="m-0 mt-16 font-serif text-h1 text-ink">{named ? t("assistant.greet", { name: named }) : t("assistant.greet_plain")}</h1>
        {bar("mt-32 w-full max-w-prose text-left")}
        <div className="mt-16 flex w-full max-w-prose flex-col items-center gap-16">
          {calm}
          {context}
          <ul className="m-0 flex list-none flex-wrap justify-center gap-8 p-0">
            {CHIPS.map((c) => (
              <li key={c.key}><button type="button" onClick={() => chip(c)} className="inline-flex h-32 items-center rounded-pill border-hair border-rule bg-surface px-12 font-sans text-caption font-medium text-ink transition-colors duration-hover ease-out hover:border-pine-2 hover:bg-ink-wash">{t(c.key)}</button></li>))}
          </ul>
          {options}
        </div>
      </div>
      {historyPanel}
      </PageShell>
    );
  }

  return (
    <PageShell width="reading" dock={false}>
    {topBar}
    <div className="mx-auto w-full max-w-prose pb-128">
      <div className="mb-24 flex items-center gap-12">
        <Nirmaya state={mood} size={56} className="flex-none" level={speech.speaking ? speech.level : undefined} />
        <h1 className="m-0 font-serif text-h2 text-ink">{t("nav.assistant")}</h1>
      </div>
      <div aria-live="polite">
            <div className="flex flex-col gap-16">
              {turns.map((x, i) => (
                <div key={i} className={cn("flex", x.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("min-w-0 max-w-[88%] rounded-panel px-16 py-16 text-body-s",
                    x.role === "user" ? "bg-ink text-bg" : x.reply?.state === "emergency" ? "sev-stop border-panel" : x.reply?.state === "refused" ? "border-panel border-dashed border-dim" : "border-hair border-rule bg-ink-wash")}>
                    {x.reply?.state === "emergency" && <p role="alert" className="m-0 mb-8 font-num text-micro uppercase tracking-micro text-alert">{t("assistant.emergency")}</p>}
                    {x.reply?.state === "refused" && <p className="m-0 mb-8"><Badge tone="draft">{t("assistant.refused")}</Badge></p>}
                    <AnswerText text={x.text} sources={x.reply?.sources ?? []} patientId={patient} className="m-0 whitespace-pre-wrap break-words leading-normal" />
                    {x.reply?.answer_en && <TranslatedNote english={x.reply.answer_en} sources={x.reply.sources} patientId={patient} />}
                    {x.steps && x.steps.length > 0 && (
                      <details className="group mt-12"><summary className="inline-flex cursor-pointer list-none items-center gap-8 rounded-pill bg-ink-wash px-12 py-4 font-sans text-caption font-medium text-dim-2 hover:text-ink [&::-webkit-details-marker]:hidden"><Icon name="check" size={12} />{t("assistant.steps_n", { n: x.steps.length })}<Icon name="chevronDown" size={12} className="transition-transform duration-hover group-open:rotate-180" /></summary><div className="mt-12"><StepList steps={x.steps} live={false} /></div></details>)}
                    {x.reply && <SourcesRow sources={x.reply.sources} patientId={patient} />}
                    {x.reply?.notes?.filter((n) => !x.text.includes(n.replace(/^Not checked: /, "").replace(/\.$/, ""))).map((n, k) => <Helper key={k} className="mt-8">{n}</Helper>)}
                    {x.reply?.provider && <p className="m-0 mt-8 font-sans text-micro text-dim-2">{t("assistant.provider", { name: x.reply.provider })}</p>}
                    {x.role === "assistant" && x.reply && <div className="mt-12 flex flex-wrap items-center gap-12"><ListenButton speech={speech} id={`turn-${i}`} text={x.text} /><button type="button" onClick={() => copy(x.text)} className="rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("common.copy")}</button></div>}
                    {x.reply?.confirm && (
                      <div className="mt-16 rounded-lg border-panel border-ink bg-bg p-16 text-ink">
                        <p className="m-0 font-semibold">{x.reply.confirm.summary}</p>
                        {x.reply.confirm.will_change && <p className="m-0 mt-4 text-caption text-dim-2">{x.reply.confirm.will_change}</p>}
                        {decided.includes(x.reply.confirm.id) ? (
                          <p className="m-0 mt-12"><Badge tone={pendingIds.includes(x.reply.confirm.id) ? "draft" : "confirmed"}>{pendingIds.includes(x.reply.confirm.id) ? t("assistant.pending") : t("assistant.decided")}</Badge></p>
                        ) : (
                          <div className="mt-12 flex gap-8"><Button onClick={() => confirm(x.reply!.confirm!)}>{t("assistant.confirm")}</Button><Button variant="ghost" onClick={() => cancel(x.reply!.confirm!)}>{t("common.cancel")}</Button></div>
                        )}
                      </div>)}
                  </div>
                </div>))}
            </div>
            {busy && (
              <div role="status" className="mt-16 rounded-panel border-hair border-rule p-16">
                <StepList steps={live.length === 0 ? [{ name: "plan", done: false }] : live} live />
              </div>)}
            <div ref={end} />
      </div>
      {error && <div className="mt-16"><ErrorNote message={error} /></div>}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg from-60% to-transparent left-rail px-gutter pb-24 pt-40">
        <div className="pointer-events-auto mx-auto flex w-full max-w-prose flex-col items-center gap-8">
          {calm}
          {context}
          {bar("w-full")}
          {options}
        </div>
      </div>
    </div>
    {historyPanel}
    </PageShell>
  );
}

function ContextChip({ label, onClear, href }: { label: string; onClear: () => void; href: string }) {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-8 rounded-pill border-panel border-ink py-2 pl-12 pr-4 font-sans text-caption font-semibold">
      <Link href={href} className="text-ink no-underline">{label}</Link>
      <button type="button" onClick={onClear} aria-label={t("assistant.ctx.remove", { name: label })} className="tap grid h-24 w-24 place-items-center rounded-pill bg-transparent text-ink hover:bg-ink-wash"><Icon name="close" size={11} /></button>
    </span>
  );
}

export default function AssistantPage() { return <Suspense fallback={null}><Assistant /></Suspense>; }
