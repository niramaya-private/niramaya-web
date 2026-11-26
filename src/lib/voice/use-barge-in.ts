"use client";
import { useEffect, useRef } from "react";

const LOUD = 0.06;     // RMS that counts as the doctor's voice over the agent (echo cancellation keeps the agent's own sound well below this)
const HOLD_MS = 300;   // it must last this long, so a cough or a knock does not cut the answer
const EVERY_MS = 50;

/**
 * Talk over the agent to stop it. While `active` (the agent is speaking in hands-free voice mode) the microphone is listened to
 * for loudness only: nothing is recorded or sent. When the doctor's voice lasts `HOLD_MS`, `onBarge` is called once, and the
 * caller stops the speech and starts listening. The microphone is released the moment `active` is false.
 */
export function useBargeIn(active: boolean, onBarge: () => void) {
  const cb = useRef(onBarge);
  cb.current = onBarge;
  useEffect(() => {
    if (!active || !navigator.mediaDevices?.getUserMedia) return;
    let dead = false, timer: ReturnType<typeof setInterval> | undefined, stream: MediaStream | undefined, ctx: AudioContext | undefined;
    void (async () => {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); } catch { return; }
      if (dead) { stream.getTracks().forEach((t) => t.stop()); return; }
      ctx = new AudioContext();
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      let loudMs = 0;
      timer = setInterval(() => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const b of buf) { const v = (b - 128) / 128; sum += v * v; }
        loudMs = Math.sqrt(sum / buf.length) > LOUD ? loudMs + EVERY_MS : 0;
        if (loudMs >= HOLD_MS) { loudMs = 0; cb.current(); }
      }, EVERY_MS);
    })();
    return () => { dead = true; if (timer) clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); void ctx?.close().catch(() => undefined); };
  }, [active]);
}
