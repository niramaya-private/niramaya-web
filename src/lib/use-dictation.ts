"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, uploadRaw } from "@/lib/api";

export type DictationStatus = "idle" | "starting" | "listening" | "paused" | "transcribing";
export interface Heard { text: string; language: string | null; engine: string | null; simulated: boolean }
const MIME = "audio/webm;codecs=opus";
const MAX_MS = 120000;

/**
 * Speaking a question or a note. Start records; Pause keeps what was said so far and Resume carries on; Stop sends the
 * whole recording to the API and hands back the text; Cancel throws it away (Escape does the same). The live level is
 * written to the `--lvl` property (0 to 1) of `meter`, which must be an ancestor of whatever draws the bar, so the bar
 * follows the real microphone without React re-rendering on every frame. Every track, the audio graph and the timers
 * are released on stop, cancel and unmount.
 */
export function useDictation({ lang, onHeard, onProblem }: { lang: string; onHeard: (h: Heard) => void; onProblem: (code: string) => void }) {
  const [status, setStatus] = useState<DictationStatus>("idle");
  const meter = useRef<HTMLElement | null>(null);
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; timer: ReturnType<typeof setTimeout>; rec: MediaRecorder; keep: boolean; paused: boolean } | null>(null);
  const cb = useRef({ onHeard, onProblem, lang });
  cb.current = { onHeard, onProblem, lang };

  const finish = useCallback((keep: boolean) => {
    const s = live.current;
    if (!s) return;
    s.keep = keep;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    if (s.rec.state !== "inactive") s.rec.stop();
    s.stream.getTracks().forEach((x) => x.stop());
    void s.ctx.close().catch(() => undefined);
    meter.current?.style.setProperty("--lvl", "0");
    live.current = null;
    if (!keep) setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) { cb.current.onProblem("MIC_UNSUPPORTED"); return; }
    setStatus("starting");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (x) { setStatus("idle"); cb.current.onProblem((x as DOMException)?.name === "NotFoundError" ? "MIC_MISSING" : "MIC_DENIED"); return; }

    const ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const rec = MediaRecorder.isTypeSupported(MIME) ? new MediaRecorder(stream, { mimeType: MIME }) : new MediaRecorder(stream);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const s = { stream, ctx, raf: 0, timer: setTimeout(() => finish(true), MAX_MS), rec, keep: true, paused: false };
    live.current = s;
    rec.onstop = () => {
      if (!s.keep) return;
      const blob = new Blob(parts, { type: rec.mimeType || MIME });
      if (blob.size < 800) { setStatus("idle"); cb.current.onProblem("NO_SPEECH"); return; }
      setStatus("transcribing");
      uploadRaw<Heard>(`/api/agent/transcribe?lang=${encodeURIComponent(cb.current.lang)}`, blob)
        .then((h) => { setStatus("idle"); cb.current.onHeard(h); })
        .catch((x) => { setStatus("idle"); cb.current.onProblem(x instanceof ApiError ? x.code : "UNKNOWN"); });
    };
    let smooth = 0;
    const tick = () => {
      let level = 0;
      if (!s.paused) {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (const b of buf) { const v = (b - 128) / 128; sum += v * v; }
        level = Math.min(1, Math.sqrt(sum / buf.length) * 5); // RMS, so speech moves it and a quiet room does not
      }
      smooth = level > smooth ? level : smooth * 0.85 + level * 0.15; // rises at once, falls gently
      meter.current?.style.setProperty("--lvl", smooth.toFixed(3));
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
    rec.start(1000);
    setStatus("listening");
  }, [finish]);

  const pause = useCallback(() => {
    const s = live.current;
    if (!s || s.rec.state !== "recording") return;
    s.rec.pause(); s.paused = true; setStatus("paused");
  }, []);
  const resume = useCallback(() => {
    const s = live.current;
    if (!s || s.rec.state !== "paused") return;
    s.rec.resume(); s.paused = false; setStatus("listening");
  }, []);

  // Escape while recording throws the recording away.
  useEffect(() => {
    if (status !== "listening" && status !== "paused") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, finish]);

  useEffect(() => () => finish(false), [finish]);

  return { status, meter, start, pause, resume, stop: () => finish(true), cancel: () => finish(false) };
}

/** The catalogue key that explains a dictation problem in plain words. */
export function dictationProblemKey(code: string): string {
  return code === "MIC_DENIED" ? "mic.denied" : code === "MIC_MISSING" ? "assistant.mic_missing" : code === "MIC_UNSUPPORTED" ? "mic.unsupported" : `error.${code}`;
}
