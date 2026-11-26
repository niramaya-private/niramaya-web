"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { speechLevel } from "@/lib/voice/audio-out";
import { forSpeech, playParts, speechParts, type Playback } from "@/lib/voice/tts-player";

export { forSpeech, speechLevel };

let warmed = false;
/** Open the connections to the speech providers once, early, so the first spoken answer does not wait for TLS. Never blocks and never complains. */
export function warmSpeech() {
  if (warmed || typeof window === "undefined") return;
  warmed = true;
  const go = () => { void api("/api/agent/speak/warm", { method: "POST" }).catch(() => { warmed = false; }); };
  if ("requestIdleCallback" in window) (window as unknown as { requestIdleCallback: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback(go, { timeout: 3000 });
  else setTimeout(go, 1500);
}

export interface SpeechFailure { code: "AUDIO_BLOCKED" | "TTS_UNAVAILABLE" | string; text: string; lang: string; key: string; parts?: string[] }

/**
 * Read an answer aloud: the API makes the audio as a stream, one short piece at a time, and the page plays the pieces as one
 * voice. The first piece starts as soon as its first bytes arrive. One answer at a time, always stoppable.
 * `playing` is the key of the answer being spoken (so each answer's Listen button knows if it is the one); a failure is
 * kept, with what was being played, so the caller can show a notice with Retry instead of failing silently.
 * `parts` (optional) is the exact list of sentences to speak, for example the short spoken version a voice turn returns.
 */
export function useSpeech(onProblem?: (code: string) => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [failure, setFailure] = useState<SpeechFailure | null>(null);
  const token = useRef(0);
  const run = useRef<Playback | null>(null);
  const problem = useRef(onProblem);
  problem.current = onProblem;

  const stop = useCallback(() => {
    token.current++;
    run.current?.stop(); run.current = null;
    setPlaying(null); setLoading(null);
  }, []);

  const speak = useCallback(async (text: string, language: string, key = "answer", parts?: string[]) => {
    stop();
    const mine = token.current;
    const list = (parts ?? speechParts(text)).map(forSpeech).filter(Boolean);
    if (list.length === 0) return;
    setFailure(null); setLoading(key);
    run.current = playParts(list, language, {
      onAudible: () => { if (mine === token.current) { setLoading(null); setPlaying(key); } },
      onEnd: () => { if (mine === token.current) stop(); },
      onError: (code) => { if (mine !== token.current) return; stop(); setFailure({ code, text, lang: language, key, parts }); problem.current?.(code); },
    });
  }, [stop]);

  const retry = useCallback(() => { if (failure) void speak(failure.text, failure.lang, failure.key, failure.parts); }, [failure, speak]);
  useEffect(() => stop, [stop]);
  return { speaking: playing !== null, loading: loading !== null, loadingKey: loading, playing, failure, speak, stop, retry, level: speechLevel, dismiss: () => setFailure(null) };
}
