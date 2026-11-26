"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, postForBlob } from "@/lib/api";

/** Source markers like [1] are for reading, not for hearing. */
export const forSpeech = (text: string) => text.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").replace(/\s{2,}/g, " ").trim();

/** Read an answer aloud: the API makes the audio, an Audio element plays it. One at a time, always stoppable. */
export function useSpeech(onProblem: (code: string) => void) {
  const [speaking, setSpeaking] = useState(false);
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null);
  const token = useRef(0);
  const problem = useRef(onProblem);
  problem.current = onProblem;

  const stop = useCallback(() => {
    token.current++;
    const a = audio.current;
    if (a) { a.el.pause(); URL.revokeObjectURL(a.url); audio.current = null; }
    setSpeaking(false);
  }, []);

  const speak = useCallback(async (text: string, language: string) => {
    stop();
    const mine = token.current;
    const clean = forSpeech(text);
    if (!clean) return;
    setSpeaking(true);
    try {
      const blob = await postForBlob("/api/agent/speak", { text: clean, language });
      if (mine !== token.current) return; // stopped or replaced while the audio was being made
      const url = URL.createObjectURL(blob);
      const el = new Audio(url);
      audio.current = { el, url };
      el.onended = () => { if (mine === token.current) stop(); };
      el.onerror = () => { if (mine === token.current) { stop(); problem.current("TTS_UNAVAILABLE"); } };
      await el.play();
    } catch (x) {
      if (mine !== token.current) return;
      stop();
      problem.current(x instanceof ApiError ? x.code : "TTS_UNAVAILABLE");
    }
  }, [stop]);

  useEffect(() => stop, [stop]);
  return { speaking, speak, stop };
}
