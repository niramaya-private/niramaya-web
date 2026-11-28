"use client";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { languageOfText } from "@/lib/script-lang";
import type { SpeechFailure, useSpeech } from "@/lib/use-speech";
import { Icon } from "@/components/app/icons";

type Speech = ReturnType<typeof useSpeech>;

/** Play or stop one answer. Shows the state: making the audio, speaking, or ready. */
export function ListenButton({ speech, id, text, lang, className }: { speech: Speech; id: string; text: string; lang?: string; className?: string }) {
  const { t } = useT();
  const mine = speech.playing === id;
  const busy = speech.loadingKey === id;
  return (
    <button type="button" aria-pressed={mine} aria-label={mine ? t("speech.stop") : t("speech.listen")} title={mine ? t("speech.stop") : t("speech.listen")}
      onClick={() => (mine ? speech.stop() : void speech.speak(text, lang ?? languageOfText(text), id))}
      className={cn("inline-flex items-center gap-[6px] rounded-pill px-[12px] py-[4px] font-sans text-caption font-semibold transition-colors duration-hover ease-out", mine ? "bg-ink text-bg" : "bg-surface text-ink hover:bg-ink-wash", className)}>
      {busy ? <span aria-hidden className="block h-[12px] w-[12px] animate-spin rounded-pill border-[2px] border-current border-t-transparent motion-reduce:animate-none" /> : <Icon name={mine ? "stop" : "speaker"} size={13} />}
      {mine ? t("speech.stop") : t("speech.listen")}
    </button>
  );
}

/** A visible notice when playback did not start, with the reason in plain words and a Retry. */
export function SpeechNotice({ failure, retry, dismiss }: { failure: SpeechFailure | null; retry: () => void; dismiss: () => void }) {
  const { t } = useT();
  if (!failure) return null;
  return (
    <p role="alert" className="m-0 flex flex-wrap items-center gap-[10px] rounded-notice border-hair border-rule bg-surface px-[14px] py-[8px] font-sans text-caption text-ink">
      <span className="min-w-0 flex-1">{t(failure.code === "AUDIO_BLOCKED" ? "speech.blocked" : "speech.failed")}</span>
      <button type="button" onClick={retry} className="rounded-pill bg-ink px-[12px] py-[4px] font-semibold text-bg hover:bg-pine">{t("speech.retry")}</button>
      <button type="button" onClick={dismiss} aria-label={t("common.dismiss")} className="rounded-pill bg-transparent px-[6px] text-dim-2 hover:text-ink"><Icon name="close" size={12} /></button>
    </p>
  );
}

/** A visible notice when the microphone or speech recognition did not work: the reason in plain words, a Retry when the recording is still there, and the keyboard as the way out. */
export function VoiceNotice({ notice, onRetry, className }: { notice: string | null; onRetry?: (() => void) | null; className?: string }) {
  const { t } = useT();
  if (!notice) return null;
  return (
    <p role="status" className={cn("m-0 flex flex-wrap items-center justify-center gap-[10px] font-sans text-caption text-dim-2", className)}>
      <span>{notice}</span>
      {onRetry && <button type="button" onClick={onRetry} className="rounded-pill bg-ink px-[12px] py-[4px] font-semibold text-bg hover:bg-pine">{t("speech.retry")}</button>}
    </p>
  );
}
