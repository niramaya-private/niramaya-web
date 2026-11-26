"use client";
import { useRef } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { dictationProblemKey, useDictation } from "@/lib/use-dictation";
import { Icon } from "@/components/app/icons";
import { useToast } from "@/components/ui/Toast";

/** Append dictated text to a field: `current` is the field's value, `onText` gets the new value. Never submits anything. */
export const appendText = (current: string, add: string, sep = " ") => (current.trim() ? `${current.replace(/\s+$/, "")}${sep}${add.trim()}` : add.trim());

/**
 * A small mic for any text field. Click to speak, the level bar follows the real microphone, the check ends the
 * recording and puts the transcript into the field as an editable draft, the x throws it away (so does Escape).
 */
export function DictateButton({ onText, lang = "auto", className }: { onText: (text: string) => void; lang?: string; className?: string }) {
  const { t } = useT();
  const { showToast } = useToast();
  const voice = useDictation({ lang, onHeard: (h) => { if (h.text.trim()) onText(h.text); }, onProblem: (code) => showToast(t(dictationProblemKey(code)), "error") });
  const box = useRef<HTMLSpanElement | null>(null);
  const recording = voice.status === "listening" || voice.status === "paused";
  return (
    <span ref={(el) => { box.current = el; voice.meter.current = el; }} className={cn("inline-flex items-center", className)}>
      {recording ? (
        <span className="inline-flex items-center gap-6 rounded-pill bg-ink-wash py-2 pl-10 pr-2">
          <span aria-hidden className="block h-[7px] w-[7px] rounded-pill bg-alert" />
          <span aria-hidden className="h-[6px] w-[44px] overflow-hidden rounded-pill bg-surface"><span className="block h-full w-full origin-left rounded-pill bg-pine-2 [transform:scaleX(var(--lvl,0))]" /></span>
          <button type="button" onClick={voice.stop} aria-label={t("dictate.use")} title={t("dictate.use")} className="grid h-[24px] w-[24px] place-items-center rounded-pill bg-ink text-bg hover:bg-pine"><Icon name="check" size={13} /></button>
          <button type="button" onClick={voice.cancel} aria-label={t("assistant.mic_cancel")} title={t("assistant.mic_cancel")} className="grid h-[24px] w-[24px] place-items-center rounded-pill bg-transparent text-dim-2 hover:text-ink"><Icon name="close" size={12} /></button>
        </span>
      ) : voice.status === "idle" ? (
        <button type="button" onClick={() => void voice.start()} aria-label={t("dictate.start")} title={t("dictate.start")} className="grid h-[28px] w-[28px] place-items-center rounded-pill bg-transparent text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"><Icon name="mic" size={15} /></button>
      ) : (
        <span role="status" aria-label={t("assistant.transcribing")} className="grid h-[28px] w-[28px] place-items-center"><span className="block h-[14px] w-[14px] animate-spin rounded-pill border-[2px] border-pine-2 border-t-transparent motion-reduce:animate-none" /></span>
      )}
    </span>
  );
}

/** A textarea or input with a mic in its corner. */
export function WithDictate({ onText, lang, children, className }: { onText: (text: string) => void; lang?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      {children}
      <DictateButton onText={onText} lang={lang} className="absolute right-8 top-6" />
    </div>
  );
}
