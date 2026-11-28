"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, uploadRaw } from "@/lib/api";
import { joinPcm, wavOf } from "@/lib/voice/pcm";
import { LiveStt } from "@/lib/voice/live-stt";
import { blip } from "@/lib/voice/audio-out";
import { mark } from "@/lib/voice/marks";

export type DictationStatus = "idle" | "starting" | "listening" | "paused" | "transcribing";
export interface Heard { text: string; language: string | null; engine: string | null; simulated: boolean }
const MAX_MS = 120000;
const HANGOVER_MS = 700;   // how long it must stay quiet after speech before hands-free mode ends the turn
const MIN_SPEECH_MS = 200; // speech shorter than this does not count (a click, a cough)

/**
 * Speaking a question or a note. Audio is captured as 16 kHz PCM by an AudioWorklet and streamed to the API while it is
 * recorded, so the words are mostly known when Stop is pressed and only the last moment is left to hear. If the live
 * socket is not available the whole recording goes up once as a WAV file (the API needs no ffmpeg for it).
 * Start records; Pause keeps what was said and Resume carries on; Stop ends it and hands back the text; Cancel throws it
 * away (Escape does too). `autoEnd` ends the turn by itself after a short quiet following speech (hands-free).
 * The live level is written to the `--lvl` property (0 to 1) of `meter`, so the bar follows the real microphone without
 * React re-rendering on every frame. Tracks, the audio graph, the socket and the timers are released on stop, cancel and unmount.
 */
export function useDictation({ lang, onHeard, onProblem, autoEnd = false, earcon = false }: { lang: string; onHeard: (h: Heard) => void; onProblem: (code: string) => void; autoEnd?: boolean; earcon?: boolean }) {
  const [status, setStatus] = useState<DictationStatus>("idle");
  const [partial, setPartial] = useState("");
  const [failed, setFailed] = useState<string | null>(null); // a problem that Retry can try again: the same audio is sent once more
  const lastPcm = useRef<Int16Array | null>(null);
  const meter = useRef<HTMLElement | null>(null);
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number; timer: ReturnType<typeof setTimeout>; chunks: Int16Array[]; stt: LiveStt; paused: boolean; rms: number; done: boolean } | null>(null);
  const cb = useRef({ onHeard, onProblem, lang, autoEnd, earcon });
  cb.current = { onHeard, onProblem, lang, autoEnd, earcon };

  const deliver = useCallback(async (pcm: Int16Array, stt: LiveStt | null) => {
    lastPcm.current = pcm; setFailed(null);
    try {
      if (pcm.length < 16000 * 0.3) { setStatus("idle"); cb.current.onProblem("NO_SPEECH"); return; }
      let heard: Heard | null = null;
      if (stt?.usable) {
        try { heard = await stt.end(); }
        catch (x) { if (x instanceof ApiError && stt.usable) throw x; } // a stated problem (nothing heard, service down); a dead socket falls through
      }
      if (!heard) heard = await uploadRaw<Heard>(`/api/agent/transcribe?lang=${encodeURIComponent(cb.current.lang)}`, wavOf(pcm));
      mark("final", { engine: heard.engine });
      setStatus("idle"); setPartial("");
      cb.current.onHeard(heard);
    } catch (x) {
      const code = x instanceof ApiError ? x.code : "UNKNOWN";
      setStatus("idle"); setPartial("");
      if (code === "STT_UNAVAILABLE" || code === "NETWORK_ERROR" || code === "SERVER_UNREACHABLE" || code === "UNKNOWN") setFailed(code); // the recording is kept for Retry
      cb.current.onProblem(code);
    }
    finally { stt?.close(); }
  }, []);

  const finish = useCallback((keep: boolean) => {
    const s = live.current;
    if (!s || s.done) return;
    s.done = true;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    s.stream.getTracks().forEach((x) => x.stop());
    void s.ctx.close().catch(() => undefined);
    meter.current?.style.setProperty("--lvl", "0");
    live.current = null;
    if (!keep) { s.stt.close(); setStatus("idle"); setPartial(""); return; }
    mark("stop");                  // the clock for this turn starts here
    setStatus("transcribing");     // the interface answers at once, before any network
    if (cb.current.earcon) blip("stop");
    void deliver(joinPcm(s.chunks), s.stt);
  }, [deliver]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") { cb.current.onProblem("MIC_UNSUPPORTED"); return; }
    setStatus("starting"); setPartial(""); setFailed(null);
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (x) { setStatus("idle"); cb.current.onProblem((x as DOMException)?.name === "NotFoundError" ? "MIC_MISSING" : "MIC_DENIED"); return; }

    const ctx = new AudioContext();
    try {
      await ctx.audioWorklet.addModule("/pcm-worklet.js");
    } catch { stream.getTracks().forEach((t) => t.stop()); void ctx.close(); setStatus("idle"); cb.current.onProblem("MIC_UNSUPPORTED"); return; }
    if (ctx.state === "suspended") void ctx.resume();
    const node = new AudioWorkletNode(ctx, "pcm-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
    const mute = ctx.createGain(); mute.gain.value = 0;
    ctx.createMediaStreamSource(stream).connect(node); node.connect(mute); mute.connect(ctx.destination); // silent, but keeps the worklet running
    const stt = new LiveStt(cb.current.lang, (t) => setPartial(t));
    const s = { stream, ctx, raf: 0, timer: setTimeout(() => finish(true), MAX_MS), chunks: [] as Int16Array[], stt, paused: false, rms: 0, done: false };
    live.current = s;

    let noise = 0, loudMs = 0, quietMs = 0, spoke = false, blocks = 0;
    node.port.onmessage = (e: MessageEvent<{ pcm: Int16Array; rms: number }>) => {
      if (s.done || s.paused) { s.rms = 0; return; }
      const { pcm, rms } = e.data;
      s.chunks.push(pcm); stt.send(pcm);
      s.rms = rms;
      // A simple endpoint detector: the room's noise level is learned from the quietest blocks, speech is clearly above it.
      blocks++;
      noise = noise === 0 ? rms : rms < noise ? noise * 0.5 + rms * 0.5 : noise * 1.01 + 0.00005; // falls fast to the quietest level, rises slowly
      const loud = blocks > 1 && rms > Math.max(0.012, Math.min(noise, 0.01) * 3); // a loud room never hides speech: the floor is capped
      if (loud) { loudMs += 100; quietMs = 0; if (loudMs >= MIN_SPEECH_MS) spoke = true; } else { quietMs += 100; if (!spoke) loudMs = 0; }
      if (cb.current.autoEnd && spoke && quietMs >= HANGOVER_MS) finish(true);
    };
    let smooth = 0;
    const tick = () => {
      const level = Math.min(1, s.rms * 5); // RMS, so speech moves it and a quiet room does not
      smooth = level > smooth ? level : smooth * 0.85 + level * 0.15; // rises at once, falls gently
      meter.current?.style.setProperty("--lvl", smooth.toFixed(3));
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
    setStatus("listening");
  }, [finish]);

  const retry = useCallback(() => {
    const pcm = lastPcm.current;
    if (!pcm) return;
    setStatus("transcribing"); void deliver(pcm, null);
  }, [deliver]);

  const pause = useCallback(() => { const s = live.current; if (s && !s.paused) { s.paused = true; setStatus("paused"); } }, []);
  const resume = useCallback(() => { const s = live.current; if (s && s.paused) { s.paused = false; setStatus("listening"); } }, []);

  // Escape while recording throws the recording away.
  useEffect(() => {
    if (status !== "listening" && status !== "paused") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, finish]);

  useEffect(() => () => finish(false), [finish]);

  return { status, partial, failed, retry, clearFailed: () => { setFailed(null); lastPcm.current = null; }, meter, start, pause, resume, stop: () => finish(true), cancel: () => finish(false) };
}

/** The catalogue key that explains a dictation problem in plain words. */
export function dictationProblemKey(code: string): string {
  return code === "MIC_DENIED" ? "mic.denied" : code === "MIC_MISSING" ? "assistant.mic_missing" : code === "MIC_UNSUPPORTED" ? "mic.unsupported" : `error.${code}`;
}
