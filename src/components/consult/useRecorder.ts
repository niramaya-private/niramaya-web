"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, uploadRaw } from "@/lib/api";

export type RecorderStatus = "idle" | "starting" | "listening" | "paused" | "denied" | "unsupported" | "norecord" | "error";
const CHUNK_MS = 4000;
const MIME = "audio/webm;codecs=opus";
export const BAR_COUNT = 16;

/**
 * Browser microphone to the consult: every 4 seconds a complete, self standing webm chunk is posted as the raw body
 * to /consults/{id}/audio?seq=n. A fresh MediaRecorder is started for each chunk, because a timesliced recorder only
 * puts the container header in the first piece and the server transcribes each chunk alone. Everything (tracks,
 * audio graph, timers, the frame loop) is released on stop and on unmount.
 *
 * pause() and finish() send the last partial chunk; discard() throws it away (lines already saved are never touched).
 * drain() resolves when every chunk sent so far has reached the server, so the notes can be read right after.
 * bar(i) registers one of the BAR_COUNT waveform bars; each frame they show the last second or so of the real microphone level.
 */
export function useRecorder(consultId: string, startSeq: number, language: string) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [failed, setFailed] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; timer: ReturnType<typeof setTimeout> | null; rec: MediaRecorder | null; stopped: boolean; discard: boolean } | null>(null);
  const pending = useRef<Set<Promise<unknown>>>(new Set());
  const seq = useRef(0);
  const startSeqRef = useRef(startSeq);
  startSeqRef.current = startSeq;
  const langRef = useRef(language);
  langRef.current = language;
  const clock = useRef<{ from: number; before: number } | null>(null);

  const flatten = () => bars.current.forEach((b) => { if (b) b.style.transform = "scaleY(0.12)"; });

  const halt = useCallback((next: RecorderStatus, discard: boolean) => {
    const s = live.current;
    if (!s) return;
    s.stopped = true;
    s.discard = discard;
    if (s.timer) clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    if (s.rec && s.rec.state !== "inactive") s.rec.stop(); // flushes the last chunk through onstop, unless it is being discarded
    s.stream.getTracks().forEach((x) => x.stop());
    void s.ctx.close().catch(() => undefined);
    flatten();
    live.current = null;
    if (clock.current) { clock.current = null; }
    setStatus((v) => (v === "listening" || v === "starting" ? next : v));
  }, []);
  const haltRef = useRef(halt);
  haltRef.current = halt;

  const start = useCallback(async () => {
    if (live.current) return;
    setFailed(null);
    const Rec = typeof MediaRecorder !== "undefined" ? MediaRecorder : null;
    if (!Rec || !navigator.mediaDevices?.getUserMedia) { setStatus("unsupported"); return; }
    setStatus("starting");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (x) { setStatus((x as DOMException)?.name === "NotFoundError" ? "unsupported" : "denied"); return; }
    const ctx = new AudioContext();
    void ctx.resume().catch(() => undefined);
    // A page opened without a click starts the audio clock suspended, which would leave the waveform flat: wake it on the first touch.
    const wake = () => { void ctx.resume().catch(() => undefined); window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
    window.addEventListener("pointerdown", wake); window.addEventListener("keydown", wake);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const s = { stream, ctx, raf: 0, timer: null as ReturnType<typeof setTimeout> | null, rec: null as MediaRecorder | null, stopped: false, discard: false };
    live.current = s;
    seq.current = Math.max(startSeqRef.current, seq.current); // never reuse a seq the server may already have
    const history = new Array(BAR_COUNT).fill(0.12);
    let last = 0;
    const tick = (now: number) => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const b of buf) { const d = (b - 128) / 128; sum += d * d; }
      const level = Math.min(1, Math.sqrt(sum / buf.length) * 6);
      if (now - last > 42) { // a new bar about every 42 ms: the waveform scrolls to the left
        history.push(Math.max(0.12, level)); history.shift(); last = now;
        for (let i = 0; i < BAR_COUNT; i++) { const el = bars.current[i]; if (el) el.style.transform = `scaleY(${history[i].toFixed(3)})`; }
      }
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);

    const cycle = () => {
      if (s.stopped) return;
      const rec = MediaRecorder.isTypeSupported(MIME) ? new MediaRecorder(stream, { mimeType: MIME }) : new MediaRecorder(stream);
      s.rec = rec;
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => {
        if (s.discard && s.stopped) return; // cross: the unsent piece is thrown away
        const blob = new Blob(parts, { type: rec.mimeType || MIME });
        if (blob.size > 800) {
          const n = seq.current++;
          const p = uploadRaw(`/api/consults/${consultId}/audio?seq=${n}${langRef.current !== "auto" ? `&lang=${encodeURIComponent(langRef.current)}` : ""}`, blob).catch((x) => {
            if (!(x instanceof ApiError)) return;
            if (x.code === "CONSENT_REQUIRED") { haltRef.current("norecord", true); setStatus("norecord"); } // the patient has not allowed recording
            else if (x.code !== "AUDIO_INVALID") setFailed(x.message); // a broken chunk is dropped quietly, the next one carries on
          });
          pending.current.add(p);
          void p.finally(() => pending.current.delete(p));
        }
      };
      rec.start();
      s.timer = setTimeout(() => { if (rec.state !== "inactive") rec.stop(); cycle(); }, CHUNK_MS);
    };
    cycle();
    clock.current = { from: Date.now(), before: 0 };
    setStatus("listening");
  }, [consultId]);

  useEffect(() => { // elapsed recording time, counted only while listening
    if (status !== "listening") return;
    const from = Date.now() - elapsed * 1000;
    const i = setInterval(() => setElapsed(Math.floor((Date.now() - from) / 1000)), 500);
    return () => clearInterval(i);
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const pause = useCallback(() => halt("paused", false), [halt]);
  const finish = useCallback(() => halt("idle", false), [halt]);
  const discard = useCallback(() => { halt("idle", true); setElapsed(0); }, [halt]);
  const drain = useCallback(async () => { await Promise.allSettled([...pending.current]); }, []);
  const bar = useCallback((i: number) => (el: HTMLSpanElement | null) => { bars.current[i] = el; }, []);

  useEffect(() => () => haltRef.current("idle", false), []);
  return { status, failed, elapsed, start, pause, finish, discard, drain, bar };
}
