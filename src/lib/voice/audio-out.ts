"use client";
/**
 * The one audio output for the page: a single AudioContext, a gain and an analyser (the mascot reads the real loudness
 * from it). Browsers only allow sound after the person has touched the page, so the first click or key press resumes it.
 */
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let buf: Uint8Array<ArrayBuffer> | null = null;

export function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC({ latencyHint: "interactive" });
      out = ctx.createGain();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      buf = new Uint8Array(analyser.fftSize);
      out.connect(analyser); analyser.connect(ctx.destination);
      if (process.env.NODE_ENV !== "production") (window as unknown as { __voiceCtx?: AudioContext }).__voiceCtx = ctx;
    } catch { ctx = null; }
  }
  return ctx;
}
export function sink(): AudioNode | null { audio(); return out; }

function unlock() {
  const c = audio();
  if (!c) return;
  void c.resume().catch(() => undefined);
  try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); } catch { /* optional */ }
}
if (typeof window !== "undefined") {
  for (const ev of ["pointerdown", "keydown"] as const) window.addEventListener(ev, unlock, { once: true, capture: true });
}

/** True when the browser would play a sound right now (the page has been touched). */
export function canSpeak(): boolean { const c = audio(); return !!c && c.state === "running"; }
export async function resume(): Promise<boolean> { const c = audio(); if (!c) return false; try { await c.resume(); } catch { /* checked below */ } return c.state === "running"; }

/** The loudness of what is playing right now, 0 to 1, read from the real audio. */
export function speechLevel(): number {
  if (!analyser || !buf) return 0;
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (const b of buf) { const v = (b - 128) / 128; sum += v * v; }
  return Math.min(1, Math.sqrt(sum / buf.length) * 4);
}

/** A very short, soft sound that says "heard you": played the moment Stop is pressed in hands-free voice mode. */
export function blip(kind: "stop") {
  const c = audio(); const o = sink();
  if (!c || !o || c.state !== "running" || kind !== "stop") return;
  const osc = c.createOscillator(); const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, c.currentTime); osc.frequency.exponentialRampToValueAtTime(660, c.currentTime + 0.06);
  g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.07);
  osc.connect(g); g.connect(o); osc.start(); osc.stop(c.currentTime + 0.08);
}
