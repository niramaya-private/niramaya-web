"use client";
import { ApiError, postForBlob, refreshTokens, tokenStore } from "@/lib/api";
import { audio, resume, sink } from "./audio-out";
import { mark } from "./marks";

/** Source markers like [1] are for reading, not for hearing. */
export const forSpeech = (text: string) => text.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").replace(/\s{2,}/g, " ").trim();

const FIRST_MIN = 24;   // a clipped first sentence is joined with the next
const GROUP_MAX = 240;  // later sentences are grouped up to this, so one answer is a few requests, not twenty
/** Cut an answer into pieces to speak. The first piece is one short sentence so the voice starts early; the rest are grouped. */
export function speechParts(text: string): string[] {
  const sentences = forSpeech(text).split(/(?<=[.!?।॥])\s+/).map((s) => s.trim()).filter(Boolean);
  const parts: string[] = [];
  for (const s of sentences) {
    const last = parts.length - 1;
    if (parts.length === 0) parts.push(s);
    else if (parts.length === 1 && parts[0].length < FIRST_MIN) parts[0] += ` ${s}`;
    else if (last > 0 && parts[last].length + s.length < GROUP_MAX) parts[last] += ` ${s}`;
    else parts.push(s);
  }
  return parts;
}

export interface PlayHandlers { onAudible: () => void; onEnd: () => void; onError: (code: string) => void }
export interface Playback { stop: () => void }
/** What the last playback measured, for the checks: gaps between sentences and chunks that arrived too late. */
export const playStats = { gaps: [] as number[], chunks: 0 };
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") (window as unknown as { __voicePlay?: unknown }).__voicePlay = playStats;

async function open(text: string, language: string, signal: AbortSignal, retry = true): Promise<Response> {
  const t = tokenStore.get();
  let res: Response;
  try {
    res = await fetch("/api/agent/speak/stream", { method: "POST", signal, body: JSON.stringify({ text, language }), headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t.access}` } : {}) } });
  } catch (x) { if (signal.aborted) throw x; throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (res.ok && res.body) return res;
  let code = res.status >= 500 ? "TTS_UNAVAILABLE" : "UNKNOWN";
  try { code = (await res.json()).error?.code ?? code; } catch { /* not json */ }
  if (res.status === 401 && code === "TOKEN_EXPIRED" && retry && (await refreshTokens())) return open(text, language, signal, false);
  throw new ApiError(code, "", res.status);
}

/**
 * Speak the parts in order, as one continuous voice. Each part is requested as streaming PCM; chunks are turned into audio
 * buffers and scheduled back to back on the audio clock, so a sentence starts the instant its first bytes arrive and the next one
 * follows with no gap. The next part is fetched while the first is still playing (two at a time: that is what the speech provider's plan allows). Stopping is immediate.
 */
export function playParts(parts: string[], language: string, h: PlayHandlers): Playback {
  const c = audio(); const dest = sink();
  let stopped = false, ended = false, started = false, cur = 0, next = 0, fetched = 0;
  const ctl = new AbortController();
  const live = new Set<AudioBufferSourceNode>();
  const qs = parts.map(() => ({ chunks: [] as Int16Array[], rate: 24000, done: false }));
  playStats.gaps = []; playStats.chunks = 0;

  const end = () => { if (!stopped && !ended) { ended = true; h.onEnd(); } };
  const fail = (code: string) => { if (stopped || ended) return; stop(); h.onError(code); };
  function stop() {
    stopped = true; ctl.abort();
    live.forEach((s) => { s.onended = null; try { s.stop(); } catch { /* not started */ } try { s.disconnect(); } catch { /* gone */ } });
    live.clear();
  }

  function schedule(pcm: Int16Array, rate: number) {
    if (!c || !dest || stopped) return;
    const b = c.createBuffer(1, pcm.length, rate);
    const f = b.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768;
    const s = c.createBufferSource();
    s.buffer = b; s.connect(dest);
    const floor = c.currentTime + 0.02;
    if (started && next < floor - 0.004) playStats.gaps.push(Math.round((floor - next) * 1000)); // the audio ran dry: chunk arrived late
    const at = Math.max(floor, next);
    s.start(at); next = at + b.duration; playStats.chunks++;
    live.add(s);
    s.onended = () => { live.delete(s); if (cur >= qs.length && live.size === 0) end(); };
    if (!started) { started = true; mark("first_audio"); h.onAudible(); }
  }
  function pump() {
    while (!stopped && cur < qs.length) {
      const q = qs[cur];
      while (q.chunks.length) schedule(q.chunks.shift() as Int16Array, q.rate);
      if (q.done) cur++; else break;
    }
    if (cur >= qs.length && live.size === 0 && !stopped) end();
  }

  async function legacy(i: number) { // an older API without the streaming route: the whole clip as a WAV
    const blob = await postForBlob("/api/agent/speak", { text: parts[i], language });
    const decoded = await c!.decodeAudioData(await blob.arrayBuffer());
    const f = decoded.getChannelData(0); const pcm = new Int16Array(f.length);
    for (let k = 0; k < f.length; k++) pcm[k] = Math.max(-1, Math.min(1, f[k])) * 32767;
    qs[i].rate = decoded.sampleRate; qs[i].chunks.push(pcm);
  }
  async function fetchPart(i: number) {
    try {
      if (i === 0) mark("tts_request");
      let res: Response;
      try { res = await open(parts[i], language, ctl.signal); }
      catch (x) { if (x instanceof ApiError && (x.status === 404 || x.status === 405)) { await legacy(i); qs[i].done = true; pump(); return; } throw x; }
      qs[i].rate = Number(res.headers.get("x-sample-rate")) || 24000;
      const reader = res.body!.getReader();
      let carry = new Uint8Array(0), first = true;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (first) { first = false; if (i === 0) mark("tts_first_byte"); }
        let data = value;
        if (carry.length) { data = new Uint8Array(carry.length + value.length); data.set(carry); data.set(value, carry.length); }
        const whole = data.length - (data.length % 2);
        carry = data.slice(whole);
        if (whole) qs[i].chunks.push(new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + whole)));
        if (i === cur) pump();
      }
      if (first) throw new ApiError("TTS_UNAVAILABLE", "", 503); // an empty answer is a failure, not silence
      qs[i].done = true; pump();
    } catch (x) {
      if (stopped || ctl.signal.aborted) return;
      fail(x instanceof ApiError ? x.code : "TTS_UNAVAILABLE");
      return;
    } finally {
      if (!stopped && fetched < parts.length) void fetchPart(fetched++);
    }
  }

  if (!c || !dest || parts.length === 0) { queueMicrotask(() => fail("TTS_UNAVAILABLE")); return { stop }; }
  void resume().then((ok) => { if (!ok && !stopped) fail("AUDIO_BLOCKED"); });
  for (; fetched < Math.min(2, parts.length); ) void fetchPart(fetched++);
  return { stop };
}
