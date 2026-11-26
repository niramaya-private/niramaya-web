"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, postForBlob } from "@/lib/api";

/** Source markers like [1] are for reading, not for hearing. */
export const forSpeech = (text: string) => text.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").replace(/\s{2,}/g, " ").trim();

// ── one shared player for the whole page ────────────────────────────────────────────────────────────────────────────
// Browsers only allow sound after the person has touched the page. The first click or key press plays a silent clip
// on the shared Audio element and resumes the shared AudioContext, so later answers can start by themselves.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
let el: HTMLAudioElement | null = null;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let buf: Uint8Array<ArrayBuffer> | null = null;
let unlockedOnce = false;

function player(): HTMLAudioElement {
  if (!el) { el = new Audio(); el.preload = "auto"; }
  return el;
}
/** Route the player through an analyser (once) so the mascot can follow the real sound. */
function tap() {
  if (analyser || typeof window === "undefined") return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    buf = new Uint8Array(analyser.fftSize);
    const src = ctx.createMediaElementSource(player());
    src.connect(analyser); analyser.connect(ctx.destination);
  } catch { analyser = null; }
}
function unlock() {
  if (unlockedOnce) return;
  unlockedOnce = true;
  const a = player();
  tap();
  void ctx?.resume().catch(() => undefined);
  const prior = a.src;
  a.src = SILENT;
  void a.play().then(() => { a.pause(); if (a.src === SILENT) a.removeAttribute("src"); else if (prior) a.src = prior; }).catch(() => { unlockedOnce = false; });
}
if (typeof window !== "undefined") {
  for (const ev of ["pointerdown", "keydown"] as const) window.addEventListener(ev, unlock, { once: true, capture: true });
}

/** The loudness of what is playing right now, 0 to 1, read from the real audio. */
export function speechLevel(): number {
  if (!analyser || !buf) return 0;
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (const b of buf) { const v = (b - 128) / 128; sum += v * v; }
  return Math.min(1, Math.sqrt(sum / buf.length) * 4);
}

export interface SpeechFailure { code: "AUDIO_BLOCKED" | "TTS_UNAVAILABLE" | string; text: string; lang: string; key: string }

/**
 * Read an answer aloud: the API makes the audio, the shared Audio element plays it. One at a time, always stoppable.
 * `playing` is the key of the answer being spoken (so each answer's Listen button knows if it is the one); a failure is
 * kept, with what was being played, so the caller can show a notice with Retry instead of failing silently.
 */
export function useSpeech(onProblem?: (code: string) => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [failure, setFailure] = useState<SpeechFailure | null>(null);
  const token = useRef(0);
  const url = useRef<string | null>(null);
  const problem = useRef(onProblem);
  problem.current = onProblem;

  const release = () => { if (url.current) { URL.revokeObjectURL(url.current); url.current = null; } };

  const stop = useCallback(() => {
    token.current++;
    if (el) { el.onended = null; el.onerror = null; el.pause(); }
    release();
    setPlaying(null); setLoading(null);
  }, []);

  const speak = useCallback(async (text: string, language: string, key = "answer") => {
    stop();
    const mine = token.current;
    const clean = forSpeech(text);
    if (!clean) return;
    setFailure(null); setLoading(key);
    const fail = (code: string) => { if (mine !== token.current) return; stop(); setFailure({ code, text, lang: language, key }); problem.current?.(code); };
    try {
      const blob = await postForBlob("/api/agent/speak", { text: clean, language });
      if (mine !== token.current) return; // stopped or replaced while the audio was being made
      const a = player();
      tap();
      void ctx?.resume().catch(() => undefined);
      release();
      url.current = URL.createObjectURL(blob);
      a.onended = () => { if (mine === token.current) stop(); };
      a.onerror = () => fail("TTS_UNAVAILABLE");
      a.src = url.current;
      setLoading(null); setPlaying(key);
      await a.play();
    } catch (x) {
      if (x instanceof DOMException && x.name === "NotAllowedError") fail("AUDIO_BLOCKED");
      else if (x instanceof DOMException && x.name === "AbortError") return; // replaced by a newer clip
      else fail(x instanceof ApiError ? x.code : "TTS_UNAVAILABLE");
    }
  }, [stop]);

  const retry = useCallback(() => { if (failure) void speak(failure.text, failure.lang, failure.key); }, [failure, speak]);
  useEffect(() => stop, [stop]);
  return { speaking: playing !== null, loading: loading !== null, loadingKey: loading, playing, failure, speak, stop, retry, level: speechLevel, dismiss: () => setFailure(null) };
}
