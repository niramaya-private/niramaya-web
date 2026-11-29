"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { BAR_COUNT, type RecorderStatus } from "./useRecorder";
import { clock } from "./format";

/** The height the page keeps clear under the columns: the pill (44) plus the 24 it floats above the edge plus 8 of air. */
export const PILL_LANE = 76;

const circle = "grid h-[28px] w-[28px] flex-none place-items-center rounded-pill transition-[transform,background-color,opacity] duration-hover ease-out active:scale-95 motion-reduce:transition-none focus-visible:outline-focus focus-visible:outline-[2px] focus-visible:outline-offset-[2px] disabled:opacity-[.5]";
const text = "inline-flex h-[28px] flex-none items-center rounded-pill px-10 font-sans text-micro font-semibold transition-colors duration-hover ease-out";

/**
 * The recorder: one small dark pill hovering over the middle of the page content, 24px above the bottom edge. Cross (throw away the
 * audio not sent yet, after a question), a live waveform of the real microphone level, the time, pause or resume, and a tick (finish
 * this stretch and read it into the notes now). No words: the state is the waveform (moving or flat and dim) and the dot (mint when
 * listening, amber while the notes update, grey when paused), also spoken through the label. Space pauses or resumes, Enter ticks,
 * Escape asks about the cross. It never ends the consult.
 */
export function RecorderPill({ status, elapsed, updating, bar, onStart, onPause, onTick, onDiscard, inline }: {
  status: RecorderStatus; elapsed: number; updating: boolean; bar: (i: number) => (el: HTMLSpanElement | null) => void;
  onStart: () => void; onPause: () => void; onTick: () => void; onDiscard: () => void;
  /** Sit in the flow of a bar (the consult footer) instead of floating over the page. */
  inline?: boolean;
}) {
  const { t } = useT();
  const [ask, setAsk] = useState(false);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const on = status === "listening";
  const open = on || status === "paused";
  const state = updating ? t("lc.pill.updating") : on ? t("lc.pill.listening") : open ? t("lc.pill.paused") : t("lc.pill.idle");

  useLayoutEffect(() => { // centre over the page content, not the window: the rail makes them differ
    const place = () => { const m = document.getElementById("main"); if (m) { const r = m.getBoundingClientRect(); setBox({ left: r.left, width: r.width }); } };
    if (inline) return;
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [inline]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (e.key === "Escape" && open) { e.preventDefault(); setAsk((v) => !v); }
      else if (e.key === " " && open && el?.tagName !== "BUTTON") { e.preventDefault(); if (on) onPause(); else onStart(); }
      else if (e.key === "Enter" && open && el?.tagName !== "BUTTON" && el?.tagName !== "A") { e.preventDefault(); onTick(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, on, onPause, onStart, onTick]);
  useEffect(() => { if (!open) setAsk(false); }, [open]);

  const problem = status === "denied" ? t("lc.pill.denied") : status === "unsupported" ? t("lc.pill.unsupported") : status === "norecord" ? t("lc.pill.norecord") : null;
  const dotColor = updating ? "var(--caution)" : on ? "var(--mint)" : "rgba(255,255,255,.4)";
  const bars = (
    <div className="flex h-[20px] items-center gap-[3px]" aria-hidden>
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span key={i} ref={bar(i)} className="block h-full w-[2px] rounded-pill bg-white" style={{ transform: "scaleY(0.12)", transition: "transform 60ms linear", opacity: on ? 1 : 0.4 }} />))}
    </div>
  );
  const time = (
    <span className="flex items-center gap-4 font-num text-[12px] tabular-nums leading-none text-white">
      <span aria-hidden className={cn("block flex-none rounded-pill", (on || updating) && "animate-pulse motion-reduce:animate-none")} style={{ width: 6, height: 6, backgroundColor: dotColor }} />{clock(elapsed * 1000)}
    </span>
  );
  return (
    <div className={inline ? "flex justify-center" : "pointer-events-none fixed bottom-24 z-30 flex justify-center"} style={inline ? undefined : box ? { left: box.left, width: box.width } : { left: 0, right: 0 }}>
      <div className="pointer-events-auto relative">
        {problem && <p role="alert" className={cn("absolute rounded-[12px] bg-[#141414] px-12 py-4 font-sans text-micro leading-[1.4] text-white", inline ? "right-full top-1/2 mr-8 w-max max-w-[16rem] -translate-y-1/2 text-left" : "bottom-full left-0 right-0 mb-8 text-center")}>{problem}</p>}
        <div role="group" aria-label={`${t("lc.pill.label")}: ${state}`} title={state} className="flex h-[44px] items-center gap-8 rounded-pill bg-[#141414] px-8 text-white shadow-overlay">
          {ask ? (
            <>
              <span className="pl-6 font-sans text-micro text-white/90">{t("lc.pill.discard_q")}</span>
              <button type="button" onClick={() => setAsk(false)} className={cn(text, "bg-[#3a3a3a] text-white hover:bg-[#4a4a4a]")}>{t("lc.pill.keep")}</button>
              <button type="button" onClick={() => { setAsk(false); onDiscard(); }} className={cn(text, "bg-white text-[#141414] hover:opacity-90")}>{t("lc.pill.discard")}</button>
            </>
          ) : open ? (
            <>
              <button type="button" onClick={() => setAsk(true)} aria-label={t("lc.pill.cross")} title={`${t("lc.pill.cross")} (Esc)`} className={cn(circle, "bg-[#3a3a3a] text-white hover:bg-[#4a4a4a]")}><Icon name="close" size={12} /></button>
              {bars}
              {time}
              <button type="button" onClick={on ? onPause : onStart} aria-label={on ? t("lc.pill.pause") : t("lc.pill.resume")} title={`${on ? t("lc.pill.pause") : t("lc.pill.resume")} (Space)`} className={cn(circle, "text-white hover:bg-white/10")}>
                {on ? <Icon name="pause" size={12} /> : <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>}
              </button>
              <button type="button" onClick={onTick} aria-label={t("lc.pill.tick")} title={`${t("lc.pill.tick")} (Enter)`} className={cn(circle, "bg-white text-[#141414] hover:opacity-90")}><Icon name="check" size={14} /></button>
            </>
          ) : (
            <>
              <span className="pl-4">{bars}</span>
              {time}
              <button type="button" onClick={onStart} disabled={status === "starting" || status === "norecord"} aria-label={status === "denied" ? t("lc.pill.retry") : t("lc.pill.start")} title={status === "denied" ? t("lc.pill.retry") : t("lc.pill.start")}
                className={cn(circle, "bg-white text-[#141414] hover:opacity-90")}><Icon name="mic" size={14} /></button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
