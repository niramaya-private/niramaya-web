"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, uploadRaw } from "@/lib/api";

export type RecorderStatus = "idle" | "starting" | "listening" | "denied" | "unsupported" | "norecord" | "error";
const CHUNK_MS = 4000;
const MIME = "audio/webm;codecs=opus";

/**
 * Browser microphone to the consult: every 4 seconds a complete, self standing webm chunk is posted as the raw body
 * to /consults/{id}/audio?seq=n. A fresh MediaRecorder is started for each chunk, because a timesliced recorder only
 * puts the container header in the first piece and the server transcribes each chunk alone. Everything (tracks,
 * audio graph, timers, the frame loop) is released on stop and on unmount.
 */
export function useRecorder(consultId: string, startSeq: number, language: string) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [failed, setFailed] = useState<string | null>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; timer: ReturnType<typeof setTimeout> | null; rec: MediaRecorder | null; stopped: boolean } | null>(null);
  const seq = useRef(0);
  const startSeqRef = useRef(startSeq);
  startSeqRef.current = startSeq;
  const langRef = useRef(language);
  langRef.current = language;

  const stop = useCallback(() => {
    const s = live.current;
    if (!s) return;
    s.stopped = true;
    if (s.timer) clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    if (s.rec && s.rec.state !== "inactive") s.rec.stop(); // flushes the last chunk through ondataavailable
    s.stream.getTracks().forEach((x) => x.stop());
    void s.ctx.close().catch(() => undefined);
    if (meter.current) meter.current.style.transform = "scaleX(0)";
    live.current = null;
    setStatus((v) => (v === "listening" || v === "starting" ? "idle" : v));
  }, []);

  const stopRef = useRef(stop);
  stopRef.current = stop;
  const start = useCallback(async () => {
    setFailed(null);
    const Rec = typeof MediaRecorder !== "undefined" ? MediaRecorder : null;
    if (!Rec || !navigator.mediaDevices?.getUserMedia) { setStatus("unsupported"); return; }
    setStatus("starting");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (x) { setStatus((x as DOMException)?.name === "NotFoundError" ? "unsupported" : "denied"); return; }
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const s = { stream, ctx, raf: 0, timer: null as ReturnType<typeof setTimeout> | null, rec: null as MediaRecorder | null, stopped: false };
    live.current = s;
    seq.current = Math.max(startSeqRef.current, seq.current); // never reuse a seq the server may already have
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const b of buf) peak = Math.max(peak, Math.abs(b - 128));
      if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, peak / 80).toFixed(3)})`;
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
        const blob = new Blob(parts, { type: rec.mimeType || MIME });
        if (blob.size > 800) {
          const n = seq.current++;
          uploadRaw(`/api/consults/${consultId}/audio?seq=${n}${langRef.current !== "auto" ? `&lang=${encodeURIComponent(langRef.current)}` : ""}`, blob).catch((x) => {
            if (!(x instanceof ApiError)) return;
            if (x.code === "CONSENT_REQUIRED") { stopRef.current(); setStatus("norecord"); } // the patient has not allowed recording
            else if (x.code !== "AUDIO_INVALID") setFailed(x.message); // a broken chunk is dropped quietly, the next one carries on
          });
        }
      };
      rec.start();
      s.timer = setTimeout(() => { if (rec.state !== "inactive") rec.stop(); cycle(); }, CHUNK_MS);
    };
    cycle();
    setStatus("listening");
  }, [consultId]);

  useEffect(() => stop, [stop]);
  return { status, failed, meter, start, stop };
}
