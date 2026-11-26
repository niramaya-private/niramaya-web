"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import type { DictationStatus } from "./useDictation";

export const HINTS = ["auto", "en-IN", "hi-IN", "ml-IN", "ta-IN", "te-IN", "kn-IN", "bn-IN", "mr-IN"] as const;
const HINT_KEY: Record<string, string> = { "en-IN": "en", "hi-IN": "hi", "ml-IN": "ml", "ta-IN": "ta", "te-IN": "te", "kn-IN": "kn", "bn-IN": "bn", "mr-IN": "mr" };

/** The one question bar: type or speak. Enter sends, Shift+Enter makes a new line. The mic swells with the voice while listening. */
export function AssistantBar({ value, onChange, onSend, busy, voice, onMic, meter, hint, onHint, simulated, inputRef, className }: {
  value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean;
  voice: DictationStatus; onMic: () => void; meter: React.MutableRefObject<HTMLElement | null>;
  hint: string; onHint: (h: string) => void; simulated: boolean; inputRef: React.RefObject<HTMLTextAreaElement>; className?: string;
}) {
  const { t } = useT();
  const field = inputRef;
  const listening = voice === "listening";
  const working = voice === "transcribing" || voice === "starting";

  // Grow with the text, up to five lines.
  const grow = useRef(() => {});
  grow.current = () => { const el = field.current; if (!el) return; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 132)}px`; };
  useEffect(() => { grow.current(); }, [value]);

  return (
    <div className={cn("rounded-[30px] border-hair border-line bg-surface shadow-[0_22px_48px_-26px_rgb(4_33_29/0.45)] transition-[border-color,box-shadow] duration-hover ease-out focus-within:border-pine-2 focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--mint)_38%,transparent),0_22px_48px_-26px_rgb(4_33_29/0.45)]", className)}>
      <div className="flex items-end gap-8 py-10 pl-24 pr-10">
        {listening || working ? (
          <div role="status" className="flex min-h-[44px] min-w-0 flex-1 items-center gap-14">
            <span aria-hidden className="block h-[10px] w-[10px] flex-none rounded-pill bg-pine-2" />
            <span className="font-sans text-body font-semibold text-ink">{listening ? t("mic.listening") : t("assistant.transcribing")}</span>
            {listening && (
              <>
                <span aria-hidden className="h-[6px] w-[min(220px,30%)] overflow-hidden rounded-pill bg-ink-wash">
                  <span className="block h-full w-full origin-left rounded-pill bg-pine-2 [transform:scaleX(var(--lvl,0))]" style={{ transition: "transform 80ms linear" }} />
                </span>
                <span className="hidden truncate font-sans text-caption text-dim-2 lg:block">{t("assistant.listening_help")}</span>
              </>)}
          </div>
        ) : (
          <textarea data-bare ref={field} rows={1} value={value} maxLength={500} id="assistant-input" data-primary-search
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend(); } }}
            aria-label={t("assistant.input")} placeholder={t("desk.ask.placeholder")}
            className="min-h-[44px] min-w-0 flex-1 resize-none bg-transparent py-10 font-sans text-[17px] leading-[1.4] text-ink placeholder:text-dim focus-visible:outline-none" />
        )}

        {simulated && !listening && !working && <span className="mb-10 inline-flex flex-none items-center rounded-pill border-hair border-dashed border-dim px-10 py-2 font-sans text-caption text-dim-2">{t("mic.simulated")}</span>}

        {!listening && !working && (
          <div className="mb-4 hidden flex-none sm:block">
            <Select aria-label={t("mic.language")} value={hint} onChange={(e) => onHint(e.target.value)} className="w-[9rem] !border-transparent !bg-transparent py-6 pl-10 pr-30 text-caption text-dim-2 hover:!bg-ink-wash">
              {HINTS.map((h) => <option key={h} value={h}>{h === "auto" ? t("mic.lang.auto") : t(`lang.${HINT_KEY[h]}`)}</option>)}
            </Select>
          </div>)}

        <button type="button" ref={(el) => { meter.current = el; }} onClick={onMic} disabled={working || busy}
          aria-label={listening ? t("assistant.mic_stop") : t("assistant.mic")} aria-pressed={listening}
          className={cn("relative grid h-[46px] w-[46px] flex-none place-items-center rounded-pill transition-colors duration-hover ease-out disabled:cursor-default disabled:opacity-[.45]",
            listening ? "bg-mint text-on-bucket" : "bg-ink-wash text-ink hover:bg-hero-field")}>
          {listening && <span aria-hidden className="absolute inset-0 rounded-pill bg-mint [transform:scale(calc(1+var(--lvl,0)*0.55))] opacity-50" style={{ transition: "transform 90ms linear" }} />}
          <Icon name={listening ? "stop" : "mic"} size={19} className="relative" />
        </button>
        <button type="button" onClick={onSend} disabled={busy || voice !== "idle" || !value.trim()} aria-label={t("assistant.send")}
          className="grid h-[46px] w-[46px] flex-none place-items-center rounded-pill bg-ink text-bg transition-colors duration-hover ease-out hover:bg-pine disabled:cursor-default disabled:opacity-[.35]">
          <Icon name="arrowUp" size={19} />
        </button>
      </div>
    </div>
  );
}
