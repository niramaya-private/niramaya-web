"use client";
import { useEffect, useRef, useState } from "react";
import type { Segment } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Helper } from "@/components/app/primitives";
import type { RecorderStatus } from "./useRecorder";

export const HINTS = ["auto", "en-IN", "hi-IN", "ml-IN", "ta-IN", "te-IN", "kn-IN", "bn-IN", "mr-IN"] as const;
const HINT_KEY: Record<string, string> = { auto: "auto", "en-IN": "en", "hi-IN": "hi", "ml-IN": "ml", "ta-IN": "ta", "te-IN": "te", "kn-IN": "kn", "bn-IN": "bn", "mr-IN": "mr" };
const NEXT: Record<string, string> = { doctor: "patient", patient: "doctor", unknown: "doctor" };

/**
 * The conversation with a speaker on every line. Doctor and Patient are a guess for lines heard through the microphone
 * (the words are read, not the voice), so those lines carry a dashed Guess mark and one tap on the name flips them.
 * A flipped line is never guessed again. Lines the doctor typed carry the speaker they chose.
 */
export function TranscriptColumn({ segments, active, locked, focusSeq, status, meter, failed, hint, onHint, onAdd, onFlip }: {
  segments: Segment[]; active: boolean; locked: boolean; focusSeq: number | null; status: RecorderStatus; meter: React.RefObject<HTMLSpanElement>; failed: string | null;
  hint: string; onHint: (h: string) => void; onAdd: (text: string, speaker: string) => Promise<void>; onFlip: (seq: number, speaker: string) => void;
}) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("doctor");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const seen = useRef<Set<number> | null>(null);
  const fresh = useRef<Set<number>>(new Set());
  if (seen.current === null) seen.current = new Set(segments.map((s) => s.seq));
  for (const s of segments) if (!seen.current.has(s.seq)) { seen.current.add(s.seq); fresh.current.add(s.seq); }
  const stick = useRef(true);
  useEffect(() => { if (stick.current) list.current?.scrollTo({ top: list.current.scrollHeight }); }, [segments.length]);
  useEffect(() => {
    if (focusSeq == null) return;
    stick.current = false;
    list.current?.querySelector(`[data-seq="${focusSeq}"]`)?.scrollIntoView({ block: "center" });
  }, [focusSeq]);

  const listening = status === "listening";
  const msg = status === "denied" ? t("mic.denied") : status === "norecord" ? t("mic.no_record") : status === "unsupported" ? t("mic.unsupported") : failed ? t("mic.upload_failed", { message: failed }) : null;
  const langs = Array.from(new Set(segments.map((s) => s.lang).filter(Boolean)));
  return (
    <Card title={t("consult.transcript")} meta={<span className="inline-flex items-center gap-8">
      {listening && <span role="status" className="inline-flex items-center gap-6 font-sans text-caption font-semibold text-alert"><span aria-hidden className="block h-8 w-8 animate-pulse rounded-pill bg-alert motion-reduce:animate-none" />{t("lc.recording")}</span>}
      <StateBadge state="draft" /></span>} className="h-full min-h-0">
      <div className="flex flex-wrap items-center gap-8 pb-10">
        {langs.map((l) => <Badge key={l} tone="neutral"><Icon name="globe" size={10} />{l}</Badge>)}
        {active && !locked && (
          <Select aria-label={t("mic.language")} value={hint} onChange={(e) => onHint(e.target.value)} disabled={listening} className="ml-auto min-w-[9rem] py-6 pl-10 pr-28 text-caption">
            {HINTS.map((h) => <option key={h} value={h}>{h === "auto" ? t("mic.lang.auto") : t(`lang.${HINT_KEY[h]}`)}</option>)}
          </Select>)}
      </div>
      {active && listening && (
        <div className="mb-10 h-6 overflow-hidden rounded-pill bg-ink-wash" aria-hidden>
          <span ref={meter} className="block h-full origin-left rounded-pill bg-ink" style={{ transform: "scaleX(0)", transition: "transform 80ms linear" }} />
        </div>)}
      {msg && <p role="alert" className="m-0 mb-10 text-caption font-semibold text-alert">{msg}</p>}
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto pr-4" aria-live="polite" onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48; }}>
        {segments.length === 0 && <Helper>{t("consult.transcript_empty")}</Helper>}
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {segments.map((s) => {
            const guess = s.speaker_by === "guess";
            const doc = s.speaker === "doctor";
            return (
              <li key={s.seq} data-seq={s.seq} className={cn("rounded-notice border-hair px-12 py-8 transition-colors duration-hover ease-out", focusSeq === s.seq ? "border-ink bg-ink-wash" : "border-transparent", fresh.current.has(s.seq) && "reveal-in")}>
                <div className="flex items-center gap-8">
                  <button type="button" disabled={locked} onClick={() => onFlip(s.seq, NEXT[s.speaker] ?? "doctor")} title={locked ? undefined : t("lc.flip")}
                    className={cn("inline-flex items-center gap-4 rounded-pill border-panel px-10 py-2 font-num text-micro uppercase tracking-micro transition-colors duration-hover ease-out",
                      doc ? "border-ink bg-ink text-bg" : s.speaker === "patient" ? "border-ink bg-transparent text-ink" : "border-dashed border-dim text-dim-2", !locked && "hover:opacity-80", guess && "border-dashed")}>
                    {t(`consult.speaker.${s.speaker}`)}{guess && <span className="normal-case tracking-normal opacity-75">{t("lc.guess")}</span>}
                  </button>
                  <span className="font-num text-micro text-dim-2">{s.seq}</span>
                  {s.text.startsWith("[simulated") && <Badge tone="unknown"><Icon name="unknown" size={10} />{t("mic.simulated")}</Badge>}
                </div>
                <p className="m-0 mt-4 break-words text-body-s leading-[1.5]">{s.text}</p>
              </li>);
          })}
        </ul>
      </div>
      {active && !locked && (
        <form className="mt-12 flex flex-col gap-8 border-t border-rule pt-12" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onAdd(text, speaker); setText(""); } finally { setBusy(false); } }}>
          <div className="flex items-center gap-8" role="group" aria-label={t("consult.speaker")}>
            {(["doctor", "patient"] as const).map((sp) => (
              <button key={sp} type="button" aria-pressed={speaker === sp} onClick={() => setSpeaker(sp)}
                className={cn("rounded-pill border-panel border-ink px-12 py-4 font-num text-micro uppercase tracking-micro transition-colors duration-hover ease-out", speaker === sp ? "bg-ink text-bg" : "bg-transparent text-ink hover:bg-ink-wash")}>{t(`consult.speaker.${sp}`)}</button>))}
          </div>
          <div className="flex gap-8">
            <Input className="min-w-0 flex-1 py-8 text-body-s" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("consult.type_line")} aria-label={t("consult.type_line")} />
            <Button type="submit" variant="ghost" disabled={busy || !text.trim()}>{t("consult.add_line")}</Button>
          </div>
        </form>)}
    </Card>
  );
}
