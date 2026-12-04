"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { REPLY_LANGUAGES } from "@/lib/script-lang";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import type { DictationStatus } from "@/lib/use-dictation";

/**
 * The one question bar: type or speak. Enter sends, Shift+Enter makes a new line. While recording the mic becomes Pause
 * (and Resume), the send button becomes Stop (end, transcribe and send at once) and a small x cancels without sending.
 * The level bar follows the real microphone through `--lvl` on `meter`, an ancestor of the bar. `partial` is the live transcript so far,
 * shown under the bar while recording; it is a draft until the turn ends.
 */
export function AssistantBar({ value, onChange, onSend, busy, voice, onMic, onStop, onCancel, meter, replyLang, onReplyLang, simulated, inputRef, className, hideLang = false, partial = "" }: {
  value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean;
  voice: DictationStatus; onMic: () => void; onStop: () => void; onCancel: () => void; meter: React.MutableRefObject<HTMLElement | null>;
  replyLang: string; onReplyLang: (h: string) => void; simulated: boolean; inputRef: React.RefObject<HTMLTextAreaElement>; className?: string; hideLang?: boolean; partial?: string;
}) {
  const { t } = useT();
  const field = inputRef;
  const recording = voice === "listening" || voice === "paused";
  const working = voice === "transcribing" || voice === "starting";

  // Grow with the text, up to five lines.
  const grow = useRef(() => {});
  grow.current = () => { const el = field.current; if (!el) return; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 132)}px`; };
  useEffect(() => { grow.current(); }, [value]);

  return (
    <div ref={(el) => { meter.current = el; }} className={cn("rounded-panel border-hair border-line bg-surface shadow-overlay transition-[border-color,box-shadow] duration-hover ease-out focus-within:border-pine-2 focus-within:shadow-overlay", className)}>
      <div className="flex items-end gap-8 py-12 pl-24 pr-12">
        {recording || working ? (
          <div role="status" className="flex min-h-44 min-w-0 flex-1 items-center gap-16">
            <span aria-hidden className={cn("block h-12 w-12 flex-none rounded-pill", voice === "listening" ? "bg-alert" : "bg-dim")} />
            <span className="flex-none font-sans text-body font-semibold text-ink">{voice === "listening" ? t("mic.listening") : voice === "paused" ? t("assistant.paused") : t("assistant.transcribing")}</span>
            {recording && (
              <span aria-hidden className="h-8 min-w-80 flex-1 overflow-hidden rounded-pill bg-ink-wash">
                <span className="block h-full w-full origin-left rounded-pill bg-pine-2 [transform:scaleX(var(--lvl,0))]" />
              </span>)}
            {recording && <button type="button" onClick={onCancel} aria-label={t("assistant.mic_cancel")} title={t("assistant.mic_cancel")} className="grid h-28 w-28 flex-none place-items-center rounded-pill bg-transparent text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"><Icon name="close" size={13} /></button>}
          </div>
        ) : (
          <textarea data-bare ref={field} rows={1} value={value} maxLength={500} id="assistant-input" data-primary-search
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend(); } }}
            aria-label={t("assistant.input")} placeholder={t("assistant.placeholder")}
            className="min-h-44 min-w-0 flex-1 resize-none bg-transparent py-12 font-sans text-input text-ink placeholder:text-dim-2 focus-visible:outline-none" />
        )}

        {simulated && !recording && !working && <span className="mb-12 inline-flex flex-none items-center rounded-pill border-hair border-dashed border-dim px-12 py-2 font-sans text-caption text-dim-2">{t("mic.simulated")}</span>}

        {!recording && !working && !hideLang && (
          <div className="mb-4 hidden flex-none sm:block">
            <Select aria-label={t("assistant.reply_lang")} title={t("assistant.reply_lang")} value={replyLang} onChange={(e) => onReplyLang(e.target.value)} className="w-[8.5rem] !border-transparent !bg-transparent py-8 pl-12 pr-32 text-caption font-medium text-ink hover:!bg-ink-wash">
              <option value="auto">{t("assistant.lang_auto")}</option>
              {REPLY_LANGUAGES.map((h) => <option key={h} value={h}>{t(`lang.${h}`)}</option>)}
            </Select>
          </div>)}

        <button type="button" onClick={onMic} disabled={working || busy}
          aria-label={voice === "listening" ? t("assistant.mic_pause") : voice === "paused" ? t("assistant.mic_resume") : t("assistant.mic")}
          className={cn("relative grid h-48 w-48 flex-none place-items-center rounded-pill transition-colors duration-hover ease-out disabled:cursor-default disabled:opacity-50", recording ? "bg-mint text-on-bucket" : "bg-ink-wash text-ink hover:bg-hero-field")}>
          <Icon name={voice === "listening" ? "pause" : "mic"} size={19} />
        </button>
        {recording ? (
          <button type="button" onClick={onStop} aria-label={t("assistant.mic_stop")}
            className="grid h-48 w-48 flex-none place-items-center rounded-pill bg-ink text-bg transition-colors duration-hover ease-out hover:bg-pine"><Icon name="stop" size={17} /></button>
        ) : (
          <button type="button" onClick={onSend} disabled={busy || voice !== "idle" || !value.trim()} aria-label={t("assistant.send")}
            className="grid h-48 w-48 flex-none place-items-center rounded-pill bg-ink text-bg transition-colors duration-hover ease-out hover:bg-pine disabled:cursor-default disabled:opacity-[.35]"><Icon name="arrowUp" size={19} /></button>)}
      </div>
      {(recording || working) && partial && <p aria-live="off" className="m-0 line-clamp-2 px-24 pb-12 font-sans text-body-s text-dim-2">{partial}</p>}
    </div>
  );
}
