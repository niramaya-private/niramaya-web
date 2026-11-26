"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, uploadRaw } from "@/lib/api";

export type DictationStatus = "idle" | "starting" | "listening" | "transcribing";
export interface Heard { text: string; language: string | null; engine: string | null; simulated: boolean }
const MIME = "audio/webm;codecs=opus";
const MAX_MS = 60000;

/**
 * One question by voice. Click to start, click again to stop and send the recording to the API, Escape to throw it away.
 * The level meter is written to the `--lvl` property of `meter` (0 to 1) so the button can swell with the voice
 * without React re-rendering on every frame. Every track, the audio graph and the timers are released on stop and on unmount.
 */
export function useDictation({ lang, onHeard, onProblem }: { lang: string; onHeard: (h: Heard) => void; onProblem: (code: string) => void }) {
  const [status, setStatus] = useState<DictationStatus>("idle");
  const meter = useRef<HTMLElement | null>(null);
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; timer: ReturnType<typeof setTimeout>; rec: MediaRecorder; keep: boolean } | null>(null);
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
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const rec = MediaRecorder.isTypeSupported(MIME) ? new MediaRecorder(stream, { mimeType: MIME }) : new MediaRecorder(stream);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const s = { stream, ctx, raf: 0, timer: setTimeout(() => finish(true), MAX_MS), rec, keep: true };
    live.current = s;
    rec.onstop = () => {
      if (!s.keep) return;
      const blob = new Blob(parts, { type: rec.mimeType || MIME });
      if (blob.size < 800) { setStatus("idle"); cb.current.onProblem("NO_SPEECH"); return; }
      setStatus("transcribing");
      const hint = cb.current.lang;
      uploadRaw<Heard>(`/api/agent/transcribe?lang=${encodeURIComponent(hint)}`, blob)
        .then((h) => { setStatus("idle"); cb.current.onHeard(h); })
        .catch((x) => { setStatus("idle"); cb.current.onProblem(x instanceof ApiError ? x.code : "UNKNOWN"); });
    };
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const b of buf) peak = Math.max(peak, Math.abs(b - 128));
      meter.current?.style.setProperty("--lvl", Math.min(1, peak / 70).toFixed(3));
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
    rec.start();
    setStatus("listening");
  }, [finish]);

  // Escape while listening throws the recording away.
  useEffect(() => {
    if (status !== "listening") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, finish]);

  useEffect(() => () => finish(false), [finish]);

  return { status, meter, start, stop: () => finish(true), cancel: () => finish(false) };
}
