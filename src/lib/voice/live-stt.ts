import { ApiError, tokenStore } from "@/lib/api";

export interface Final { text: string; language: string | null; engine: string | null; simulated: boolean }

function base(): string {
  const env = process.env.NEXT_PUBLIC_WS_URL;
  return env || `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
}

/** Errors the server states in words (nothing heard, speech service down): show them. Anything else means the socket did not work and the one-shot upload takes over. */
const STATED = new Set(["NO_SPEECH", "STT_UNAVAILABLE", "AUDIO_INVALID", "AGENT_RATE_LIMIT"]);

/**
 * The live transcription socket. Audio goes out as it is recorded (binary PCM, 16 kHz mono), words come back while the
 * person is still talking, and `end()` asks for the final text, which is quick because only the last moment is left.
 * `usable` turns false the moment the socket cannot be relied on; the caller then uploads the whole recording instead.
 */
export class LiveStt {
  usable = true;
  private ws: WebSocket | null = null;
  private opened = false;
  private backlog: Int16Array[] = [];
  private waiter: { ok: (f: Final) => void; no: (e: unknown) => void } | null = null;
  private result: Final | ApiError | null = null;

  constructor(lang: string, private onPartial: (text: string) => void) {
    const t = tokenStore.get();
    if (!t || typeof WebSocket === "undefined") { this.usable = false; return; }
    try {
      const ws = new WebSocket(`${base()}/api/agent/transcribe/stream?token=${encodeURIComponent(t.access)}&lang=${encodeURIComponent(lang)}`);
      ws.binaryType = "arraybuffer";
      ws.onopen = () => { this.opened = true; for (const b of this.backlog) ws.send(b); this.backlog = []; };
      ws.onmessage = (e) => {
        let m: { type: string; text?: string; code?: string; language?: string | null; engine?: string | null; simulated?: boolean };
        try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.type === "partial") this.onPartial(m.text ?? "");
        else if (m.type === "final") this.settle({ text: m.text ?? "", language: m.language ?? null, engine: m.engine ?? null, simulated: !!m.simulated });
        else if (m.type === "error") { if (!STATED.has(m.code ?? "")) this.usable = false; this.settle(new ApiError(m.code ?? "UNKNOWN", "", 0)); }
      };
      ws.onerror = () => { this.usable = false; };
      ws.onclose = () => { if (!this.result) { this.usable = false; this.settle(new ApiError("NETWORK_ERROR", "", 0)); } };
      this.ws = ws;
    } catch { this.usable = false; }
  }

  private settle(r: Final | ApiError) {
    if (this.result) return;
    this.result = r;
    if (this.waiter) { if (r instanceof ApiError) this.waiter.no(r); else this.waiter.ok(r); this.waiter = null; }
  }

  send(pcm: Int16Array) {
    if (!this.usable || !this.ws) return;
    if (this.opened && this.ws.readyState === WebSocket.OPEN) this.ws.send(pcm);
    else this.backlog.push(pcm);
  }

  /** Ends the speech and returns the final text. Rejects with an ApiError; `usable` says whether the one-shot upload should be tried. */
  end(timeoutMs = 8000): Promise<Final> {
    if (!this.usable || !this.ws) return Promise.reject(new ApiError("NETWORK_ERROR", "", 0));
    if (this.result) return this.result instanceof ApiError ? Promise.reject(this.result) : Promise.resolve(this.result);
    return new Promise<Final>((ok, no) => {
      this.waiter = { ok, no };
      const send = () => { try { this.ws?.send("end"); } catch { this.usable = false; this.settle(new ApiError("NETWORK_ERROR", "", 0)); } };
      if (this.ws!.readyState === WebSocket.OPEN) send(); else this.ws!.addEventListener("open", send, { once: true });
      setTimeout(() => { this.usable = false; this.settle(new ApiError("NETWORK_ERROR", "", 0)); }, timeoutMs);
    });
  }

  close() { try { this.ws?.close(); } catch { /* already closed */ } this.ws = null; }
}
