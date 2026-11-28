"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { dictationProblemKey, useDictation } from "@/lib/use-dictation";
import { languageOfText, REPLY_LANGUAGES } from "@/lib/script-lang";
import { useAgentRun } from "@/lib/use-agent-run";
import { useSpeech, warmSpeech } from "@/lib/use-speech";
import { useBargeIn } from "@/lib/voice/use-barge-in";
import { Switch } from "@/components/app/Switch";
import { ListenButton, SpeechNotice, VoiceNotice } from "./Listen";
import { AssistantBar } from "@/app/(app)/assistant/_components/AssistantBar";
import { StepList, TranslatedNote } from "@/components/agent/parts";
import { AnswerText, SourcesRow } from "@/components/agent/citations";
import { Nirmaya, type NirmayaState } from "@/components/mascot/Nirmaya";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { useAgentScopeValue } from "./scope";

const CHIPS = {
  general: ["pa.chip.g1", "pa.chip.g2", "pa.chip.g3"],
  patient: ["pa.chip1", "pa.chip2", "pa.chip3"],
  consult: ["pa.chip.c1", "pa.chip.c2", "pa.chip.c3"],
} as const;

/** Chips that open a question to finish (the doctor completes it and sends) instead of asking at once; the text is what goes in the box. */
const FILL: Record<string, string> = { "pa.chip.g2": "assistant.chip.rules.text" };

/** The pages that have no dock: the Assistant page is the agent, and the live desk is a kiosk surface. */
const NO_DOCK = ["/assistant", "/desk"];

/**
 * The one floating agent, on every app page except the Assistant and the Live desk. It is scoped by where you are:
 * a patient's chart asks about that patient, a live consult about that consult and its patient, anywhere else it is
 * general. By text or by voice; in voice mode only the mascot shows (listening, thinking, speaking) and the answer
 * is read aloud, tap it to stop. The panel is always the same size and sits in the same corner; PageShell keeps the
 * right-hand 72px lane of every page clear of the button (a 40px circle there, 64px from 1800px wide).
 */
export function AgentDock() {
  const { t, err } = useT();
  const pathname = usePathname();
  const pub = useAgentScopeValue();
  const fromPath = /^\/patients\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const consultFromPath = /^\/consults\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const patientId = pub?.patient_id ?? fromPath;
  const consultId = pub?.consult_id ?? consultFromPath;
  const kind: keyof typeof CHIPS = consultId ? "consult" : patientId ? "patient" : "general";
  const scopeKey = `${kind}:${consultId ?? ""}:${patientId ?? ""}`;
  const scopeLabel = kind === "general" ? t("pa.scope.general") : t(kind === "consult" ? "pa.scope.consult" : "pa.scope.patient", { name: pub?.label ?? "" }).replace(/:\s*$/, "");
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1800px)");
    const on = () => setWide(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const [voiceMode, setVoiceMode] = useState(false);
  const [replyLang, setReplyLang] = useState("auto");
  const [q, setQ] = useState("");
  const [simulated, setSimulated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The same remembered Read answers aloud switch as the assistant page. Voice in always means voice out.
  const [aloud, setAloudState] = useState(false);
  useEffect(() => { try { setAloudState(localStorage.getItem("niramaya.aloud") === "1"); } catch { /* stays off */ } }, []);
  const setAloud = (v: boolean) => { setAloudState(v); try { localStorage.setItem("niramaya.aloud", v ? "1" : "0"); } catch { /* not remembered */ } };
  const field = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const agent = useAgentRun({ ...(patientId ? { patient_id: patientId } : {}), ...(consultId ? { consult_id: consultId } : {}) });
  const speech = useSpeech();

  const answerLang = (message: string, heard?: string) => replyLang !== "auto" ? replyLang : heard && REPLY_LANGUAGES.includes(heard as (typeof REPLY_LANGUAGES)[number]) ? heard : languageOfText(message);
  async function ask(text: string, heard?: string, speak = false) {
    if (!text.trim() || agent.busy) return;
    setQ(""); setNotice(null); setSimulated(false); speech.stop();
    const lang = answerLang(text, heard);
    const r = await agent.send(text, lang, { voice: speak });
    // A spoken question gets the short spoken version; a typed one with Read aloud on gets the whole answer.
    if (r && (speak || voiceMode || aloud)) void speech.speak(r.answer, lang, `dock-${agent.turns.length + 1}`, speak ? r.spoken?.sentences : undefined);
  }
  const fill = (k: string) => {
    const tpl = FILL[k];
    if (!tpl) { void ask(t(k)); return; }
    setQ(t(tpl)); setSimulated(false);
    requestAnimationFrame(() => { const el = field.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  };
  const voice = useDictation({
    lang: replyLang,
    onHeard: (h) => { setQ(h.text); setSimulated(h.simulated); if (!h.simulated && h.text.trim()) void ask(h.text, h.language?.slice(0, 2), true); },
    onProblem: (code) => setNotice(t(dictationProblemKey(code))),
    autoEnd: voiceMode,  // hands-free: the turn ends by itself after a short quiet
    earcon: voiceMode,
  });
  useEffect(() => { warmSpeech(); }, []);
  const mic = () => { setNotice(null); voice.clearFailed(); speech.stop(); if (voice.status === "listening") voice.pause(); else if (voice.status === "paused") voice.resume(); else void voice.start(); };

  // A different patient is a different conversation.
  useEffect(() => { agent.reset(); speech.stop(); voice.cancel(); setQ(""); }, [scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [agent.turns, agent.live]);
  useEffect(() => { if (!open) { voice.cancel(); speech.stop(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const recording = voice.status === "listening" || voice.status === "paused";
  // Hands-free: talking over the agent stops it at once and the doctor's turn begins.
  useBargeIn(open && voiceMode && speech.speaking && voice.status === "idle", () => { speech.stop(); void voice.start(); });
  const mood: NirmayaState = recording ? "listening" : voice.status === "transcribing" || agent.busy ? "thinking" : speech.speaking ? "speaking" : agent.error ? "error" : "idle";
  if (NO_DOCK.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  const openLabel = t(kind === "consult" ? "pa.open_consult" : kind === "patient" ? "pa.open" : "pa.open_general");

  const word = recording ? (voice.status === "paused" ? t("assistant.paused") : t("mic.listening")) : voice.status === "transcribing" ? t("assistant.transcribing") : agent.busy ? t("pa.thinking") : speech.speaking ? t("pa.speaking") : t("pa.ready");

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={openLabel} title={openLabel}
          className="fixed bottom-24 right-16 z-30 grid size-40 place-items-center rounded-pill bg-transparent transition-transform duration-hover ease-out hover:-translate-y-2 min-[1800px]:right-24 min-[1800px]:size-64">
          <Nirmaya state={mood} size={wide ? 64 : 40} />
        </button>)}
      {open && (
        <section aria-label={t("pa.title")} className="arrive-in fixed bottom-24 right-24 z-30 flex h-[min(640px,calc(100vh-48px))] w-agent max-w-[calc(100vw-48px)] flex-col overflow-hidden rounded-panel border-hair border-rule bg-surface shadow-overlay">
          <header className="flex flex-none items-center justify-between gap-8 border-b border-rule px-16 py-12">
            <div className="min-w-0">
              <h2 className="m-0 font-serif text-h4 font-medium text-ink">{t("pa.title")}</h2>
              <p className="m-0 truncate font-sans text-xs text-dim-2" title={scopeLabel}>{scopeLabel}</p>
            </div>
            <div className="flex items-center gap-8">
              <button type="button" onClick={() => { setVoiceMode((v) => !v); voice.cancel(); speech.stop(); }} aria-pressed={voiceMode}
                className={cn("inline-flex items-center gap-8 rounded-pill px-12 py-4 font-sans text-caption font-semibold transition-colors duration-hover ease-out", voiceMode ? "bg-ink text-bg" : "bg-ink-wash text-ink hover:bg-hero-field")}>
                <Icon name={voiceMode ? "insights" : "mic"} size={13} />{voiceMode ? t("pa.text_mode") : t("pa.voice_mode")}
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="grid h-32 w-32 place-items-center rounded-pill bg-transparent text-dim-2 hover:bg-ink-wash hover:text-ink"><Icon name="close" size={15} /></button>
            </div>
          </header>

          {voiceMode ? (
            <div ref={(el) => { voice.meter.current = el; }} className="flex min-h-0 flex-1 flex-col items-center justify-center gap-16 px-24 text-center">
              <button type="button" onClick={() => speech.stop()} disabled={!speech.speaking} aria-label={t("assistant.aloud_stop")} className="grid size-[240px] place-items-center bg-transparent disabled:cursor-default">
                <span className="block [transform:scale(calc(1+var(--lvl,0)*0.1))]" style={{ transition: "transform 90ms linear" }}><Nirmaya state={mood} size={220} level={speech.speaking ? speech.level : undefined} /></span>
              </button>
              <p role="status" className="m-0 font-sans text-caption font-medium text-dim-2">{word}</p>
              <div className="flex items-center gap-12">
                {recording && <button type="button" onClick={voice.cancel} aria-label={t("assistant.mic_cancel")} className="grid h-44 w-44 place-items-center rounded-pill bg-ink-wash text-ink hover:bg-hero-field"><Icon name="close" size={16} /></button>}
                <button type="button" onClick={mic} disabled={agent.busy || voice.status === "transcribing"} aria-label={voice.status === "listening" ? t("assistant.mic_pause") : voice.status === "paused" ? t("assistant.mic_resume") : t("assistant.mic")}
                  className={cn("grid h-64 w-64 place-items-center rounded-pill transition-colors duration-hover ease-out disabled:opacity-50", recording ? "bg-mint text-on-bucket" : "bg-ink text-bg hover:bg-pine")}><Icon name={voice.status === "listening" ? "pause" : "mic"} size={24} /></button>
                {recording && <button type="button" onClick={voice.stop} aria-label={t("assistant.mic_stop")} className="grid h-44 w-44 place-items-center rounded-pill bg-ink text-bg hover:bg-pine"><Icon name="stop" size={16} /></button>}
              </div>
              {voice.partial && (recording || voice.status === "transcribing") && <p aria-live="off" className="m-0 line-clamp-3 max-w-full font-sans text-body-s text-dim-2">{voice.partial}</p>}
              <VoiceNotice notice={notice} onRetry={voice.failed ? () => { setNotice(null); voice.retry(); } : null} />
              <SpeechNotice failure={speech.failure} retry={speech.retry} dismiss={speech.dismiss} />
              {agent.error != null && <p role="alert" className="m-0 font-sans text-caption text-alert">{err(agent.error)}</p>}
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-16 py-16" aria-live="polite">
                {agent.turns.length === 0 && !agent.busy ? (
                  <div className="flex flex-col items-center gap-12 py-16 text-center">
                    <Nirmaya state={mood} size={96} level={speech.speaking ? speech.level : undefined} />
                    <ul className="m-0 flex list-none flex-col gap-8 p-0">{CHIPS[kind].map((k) => <li key={k}><button type="button" onClick={() => fill(k)} className="inline-flex h-32 items-center rounded-pill border-hair border-rule bg-surface px-12 font-sans text-caption font-medium text-ink transition-colors duration-hover ease-out hover:border-pine-2 hover:bg-ink-wash">{t(k)}</button></li>)}</ul>
                  </div>
                ) : (
                  <div className="flex flex-col gap-12">
                    {agent.turns.map((x, i) => (
                      <div key={i} className={cn("flex", x.role === "user" ? "justify-end" : "justify-start")}>
                        <div className={cn("min-w-0 max-w-[92%] rounded-lg px-16 py-12 font-sans text-body-s", x.role === "user" ? "bg-ink text-bg" : "border-hair border-rule bg-ink-wash text-ink")}>
                          <AnswerText text={x.text} sources={x.reply?.sources ?? []} patientId={patientId} className="m-0 whitespace-pre-wrap break-words leading-normal" />
                          {x.reply?.answer_en && <TranslatedNote english={x.reply.answer_en} sources={x.reply.sources} patientId={patientId} />}
                          {x.reply && <SourcesRow sources={x.reply.sources} patientId={patientId} />}
                          {x.role === "assistant" && x.reply && <div className="mt-8"><ListenButton speech={speech} id={`dock-${i}`} text={x.text} /></div>}
                          {x.steps && x.steps.length > 0 && <details className="group mt-8"><summary className="inline-flex cursor-pointer list-none items-center gap-8 rounded-pill bg-surface px-12 py-2 text-caption font-medium text-dim-2 [&::-webkit-details-marker]:hidden"><Icon name="check" size={11} />{t("assistant.steps_n", { n: x.steps.length })}</summary><div className="mt-8"><StepList steps={x.steps} live={false} /></div></details>}
                        </div>
                      </div>))}
                    {agent.busy && <div role="status" className="rounded-lg border-hair border-rule p-12"><StepList steps={agent.live.length === 0 ? [{ name: "plan", done: false }] : agent.live} live /></div>}
                    {agent.error != null && <p role="alert" className="m-0 font-sans text-caption text-alert">{err(agent.error)}</p>}
                    <div ref={end} />
                  </div>)}
              </div>
              <div className="flex-none border-t border-rule px-16 pb-16 pt-12">
                <div className="mb-8 flex items-center justify-between gap-8">
                  <label className="flex items-center gap-8 font-sans text-caption text-dim-2"><span>{t("assistant.reply_lang")}</span>
                    <span className="block w-[120px]"><Select aria-label={t("assistant.reply_lang")} value={replyLang} onChange={(e) => setReplyLang(e.target.value)} className="py-4 pl-12 pr-28 text-caption">
                      <option value="auto">{t("assistant.lang_auto")}</option>{REPLY_LANGUAGES.map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}</Select></span></label>
                  {agent.turns.length > 0 && <button type="button" onClick={agent.reset} className="rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("assistant.new")}</button>}
                </div>
                <VoiceNotice notice={notice} onRetry={voice.failed ? () => { setNotice(null); voice.retry(); } : null} className="mb-8 justify-start" />
                <div className="mb-8"><SpeechNotice failure={speech.failure} retry={speech.retry} dismiss={speech.dismiss} /></div>
                <div className="mb-8"><Switch checked={aloud} onChange={(v) => { setAloud(v); if (!v) speech.stop(); }} label={t("assistant.aloud")} hint={t("assistant.aloud_note")} /></div>
                <AssistantBar value={q} onChange={(v) => { setQ(v); setSimulated(false); }} onSend={() => void ask(q)} busy={agent.busy} voice={voice.status} onMic={mic} onStop={voice.stop} onCancel={voice.cancel} meter={voice.meter}
                  replyLang={replyLang} onReplyLang={setReplyLang} simulated={simulated} inputRef={field} partial={voice.partial} hideLang className="rounded-panel shadow-none focus-within:shadow-none" />
              </div>
            </>)}
        </section>)}
    </>
  );
}
