"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { dictationProblemKey, useDictation } from "@/lib/use-dictation";
import { languageOfText, REPLY_LANGUAGES } from "@/lib/script-lang";
import { useAgentRun } from "@/lib/use-agent-run";
import { useSpeech } from "@/lib/use-speech";
import { AssistantBar } from "@/app/(app)/assistant/_components/AssistantBar";
import { SourceBadge, StepList, TranslatedNote } from "@/components/agent/parts";
import { Nirmaya, type NirmayaState } from "@/components/mascot/Nirmaya";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";

const CHIPS = ["pa.chip1", "pa.chip2", "pa.chip3"];

/**
 * The mascot in the corner of the patient section. It answers about the open patient, by text or by voice. In voice
 * mode only the mascot shows (listening, thinking, speaking) and the answer is read aloud; tap it to stop.
 */
export function PatientAssistant({ patientId }: { patientId: string | null }) {
  const { t, err } = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [replyLang, setReplyLang] = useState("auto");
  const [q, setQ] = useState("");
  const [simulated, setSimulated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const agent = useAgentRun(patientId ? { patient_id: patientId } : {});
  const speech = useSpeech((code) => setNotice(t(dictationProblemKey(code))));

  const answerLang = (message: string, heard?: string) => replyLang !== "auto" ? replyLang : heard && REPLY_LANGUAGES.includes(heard as (typeof REPLY_LANGUAGES)[number]) ? heard : languageOfText(message);
  async function ask(text: string, heard?: string, speak = false) {
    if (!text.trim() || agent.busy) return;
    setQ(""); setNotice(null); setSimulated(false); speech.stop();
    const lang = answerLang(text, heard);
    const r = await agent.send(text, lang);
    if (r && (speak || voiceMode) && (r.state === "answered" || r.state === "confirm" || r.answer.length <= 200)) void speech.speak(r.answer, lang);
  }
  const voice = useDictation({
    lang: replyLang,
    onHeard: (h) => { setQ(h.text); setSimulated(h.simulated); if (!h.simulated && h.text.trim()) void ask(h.text, h.language?.slice(0, 2), true); },
    onProblem: (code) => setNotice(t(dictationProblemKey(code))),
  });
  const mic = () => { setNotice(null); if (voice.status === "listening") voice.pause(); else if (voice.status === "paused") voice.resume(); else { speech.stop(); void voice.start(); } };

  // A different patient is a different conversation.
  useEffect(() => { agent.reset(); speech.stop(); voice.cancel(); setQ(""); }, [patientId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [agent.turns, agent.live]);
  useEffect(() => { if (!open) { voice.cancel(); speech.stop(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const recording = voice.status === "listening" || voice.status === "paused";
  const mood: NirmayaState = recording ? "listening" : voice.status === "transcribing" || agent.busy ? "thinking" : speech.speaking ? "speaking" : agent.error ? "error" : "idle";
  if (pathname === "/assistant" || pathname === "/desk") return null;

  const word = recording ? (voice.status === "paused" ? t("assistant.paused") : t("mic.listening")) : voice.status === "transcribing" ? t("assistant.transcribing") : agent.busy ? t("pa.thinking") : speech.speaking ? t("pa.speaking") : t("pa.ready");

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={t("pa.open")} title={t("pa.open")}
          className="fixed bottom-24 right-24 z-30 grid h-[68px] w-[68px] place-items-center rounded-pill border-hair border-rule bg-surface shadow-[0_14px_34px_-14px_rgb(4_33_29/0.5)] transition-transform duration-hover ease-out hover:-translate-y-[2px]">
          <Nirmaya state={mood} size={60} />
        </button>)}
      {open && (
        <section aria-label={t("pa.title")} className="arrive-in fixed bottom-24 right-24 z-30 flex h-[min(640px,calc(100vh-48px))] w-[420px] max-w-[calc(100vw-48px)] flex-col overflow-hidden rounded-[24px] border-hair border-rule bg-surface shadow-[0_28px_70px_-24px_rgb(4_33_29/0.5)]">
          <header className="flex flex-none items-center justify-between gap-8 border-b border-rule px-18 py-12">
            <h2 className="m-0 font-serif text-h4 font-medium text-ink">{t("pa.title")}</h2>
            <div className="flex items-center gap-6">
              <button type="button" onClick={() => { setVoiceMode((v) => !v); voice.cancel(); speech.stop(); }} aria-pressed={voiceMode}
                className={cn("inline-flex items-center gap-6 rounded-pill px-12 py-4 font-sans text-caption font-semibold transition-colors duration-hover ease-out", voiceMode ? "bg-ink text-bg" : "bg-ink-wash text-ink hover:bg-hero-field")}>
                <Icon name={voiceMode ? "insights" : "mic"} size={13} />{voiceMode ? t("pa.text_mode") : t("pa.voice_mode")}
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="grid h-[30px] w-[30px] place-items-center rounded-pill bg-transparent text-dim-2 hover:bg-ink-wash hover:text-ink"><Icon name="close" size={15} /></button>
            </div>
          </header>

          {voiceMode ? (
            <div ref={(el) => { voice.meter.current = el; }} className="flex min-h-0 flex-1 flex-col items-center justify-center gap-18 px-22 text-center">
              <button type="button" onClick={() => speech.stop()} disabled={!speech.speaking} aria-label={t("assistant.aloud_stop")} className="relative grid h-[240px] w-[240px] place-items-center bg-transparent disabled:cursor-default">
                <span aria-hidden className="absolute inset-[18px] rounded-pill border-[3px] border-mint [transform:scale(calc(1+var(--lvl,0)*0.28))] opacity-70" style={{ transition: "transform 90ms linear" }} />
                <Nirmaya state={mood} size={220} className="relative" />
              </button>
              <p role="status" className="m-0 font-sans text-caption font-medium text-dim-2">{word}</p>
              <div className="flex items-center gap-12">
                {recording && <button type="button" onClick={voice.cancel} aria-label={t("assistant.mic_cancel")} className="grid h-[44px] w-[44px] place-items-center rounded-pill bg-ink-wash text-ink hover:bg-hero-field"><Icon name="close" size={16} /></button>}
                <button type="button" onClick={mic} disabled={agent.busy || voice.status === "transcribing"} aria-label={voice.status === "listening" ? t("assistant.mic_pause") : voice.status === "paused" ? t("assistant.mic_resume") : t("assistant.mic")}
                  className={cn("grid h-[64px] w-[64px] place-items-center rounded-pill transition-colors duration-hover ease-out disabled:opacity-[.45]", recording ? "bg-mint text-on-bucket" : "bg-ink text-bg hover:bg-pine")}><Icon name={voice.status === "listening" ? "pause" : "mic"} size={24} /></button>
                {recording && <button type="button" onClick={voice.stop} aria-label={t("assistant.mic_stop")} className="grid h-[44px] w-[44px] place-items-center rounded-pill bg-ink text-bg hover:bg-pine"><Icon name="stop" size={16} /></button>}
              </div>
              {notice && <p role="status" className="m-0 font-sans text-caption text-dim-2">{notice}</p>}
              {agent.error != null && <p role="alert" className="m-0 font-sans text-caption text-alert">{err(agent.error)}</p>}
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-18 py-14" aria-live="polite">
                {agent.turns.length === 0 && !agent.busy ? (
                  <div className="flex flex-col items-center gap-12 py-14 text-center">
                    <Nirmaya state={mood} size={96} />
                    <ul className="m-0 flex list-none flex-col gap-6 p-0">{CHIPS.map((k) => <li key={k}><button type="button" onClick={() => void ask(t(k))} className="rounded-pill border-hair border-rule bg-surface px-14 py-6 font-sans text-caption font-medium text-ink transition-colors duration-hover ease-out hover:border-pine-2 hover:bg-ink-wash">{t(k)}</button></li>)}</ul>
                  </div>
                ) : (
                  <div className="flex flex-col gap-12">
                    {agent.turns.map((x, i) => (
                      <div key={i} className={cn("flex", x.role === "user" ? "justify-end" : "justify-start")}>
                        <div className={cn("min-w-0 max-w-[92%] rounded-[18px] px-14 py-10 font-sans text-body-s", x.role === "user" ? "bg-ink text-bg" : "border-hair border-rule bg-ink-wash text-ink")}>
                          <p className="m-0 whitespace-pre-wrap break-words leading-[1.5]">{x.text}</p>
                          {x.reply?.answer_en && <TranslatedNote english={x.reply.answer_en} />}
                          {x.reply && x.reply.sources.length > 0 && <div className="mt-8 flex flex-wrap gap-4">{x.reply.sources.filter((s, n, all) => all.findIndex((o) => o.label === s.label) === n).slice(0, 6).map((s, n) => <SourceBadge key={`${n}-${s.type}`} s={s} />)}</div>}
                          {x.steps && x.steps.length > 0 && <details className="group mt-8"><summary className="inline-flex cursor-pointer list-none items-center gap-6 rounded-pill bg-surface px-10 py-2 text-caption font-medium text-dim-2 [&::-webkit-details-marker]:hidden"><Icon name="check" size={11} />{t("assistant.steps_n", { n: x.steps.length })}</summary><div className="mt-8"><StepList steps={x.steps} live={false} /></div></details>}
                        </div>
                      </div>))}
                    {agent.busy && <div role="status" className="rounded-[18px] border-hair border-rule p-12"><StepList steps={agent.live.length === 0 ? [{ name: "plan", done: false }] : agent.live} live /></div>}
                    {agent.error != null && <p role="alert" className="m-0 font-sans text-caption text-alert">{err(agent.error)}</p>}
                    <div ref={end} />
                  </div>)}
              </div>
              <div className="flex-none border-t border-rule px-14 pb-14 pt-10">
                <div className="mb-8 flex items-center justify-between gap-10">
                  <label className="flex items-center gap-6 font-sans text-caption text-dim-2"><span>{t("assistant.reply_lang")}</span>
                    <span className="block w-[110px]"><Select aria-label={t("assistant.reply_lang")} value={replyLang} onChange={(e) => setReplyLang(e.target.value)} className="py-4 pl-10 pr-[28px] text-caption">
                      <option value="auto">{t("assistant.lang_auto")}</option>{REPLY_LANGUAGES.map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}</Select></span></label>
                  {agent.turns.length > 0 && <button type="button" onClick={agent.reset} className="rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("assistant.new")}</button>}
                </div>
                {notice && <p role="status" className="m-0 mb-8 font-sans text-caption text-dim-2">{notice}</p>}
                <AssistantBar value={q} onChange={(v) => { setQ(v); setSimulated(false); }} onSend={() => void ask(q)} busy={agent.busy} voice={voice.status} onMic={mic} onStop={voice.stop} onCancel={voice.cancel} meter={voice.meter}
                  replyLang={replyLang} onReplyLang={setReplyLang} simulated={simulated} inputRef={field} hideLang className="rounded-[24px]" />
              </div>
            </>)}
        </section>)}
    </>
  );
}
