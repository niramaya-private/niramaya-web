import { refreshTokens, tokenStore } from "./api";
import type { LiveEvent } from "./types";

export type FeedStatus = "connecting" | "open" | "reconnecting" | "closed";

function wsBase(): string {
  const env = process.env.NEXT_PUBLIC_WS_URL;
  if (env) return env;
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
}

/** Doctor live feed. Reconnects with backoff and resumes after the last seq it saw. */
export class LiveFeed {
  private ws: WebSocket | null = null;
  private lastSeq: number | null = null;
  private attempt = 0;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private onEvent: (e: LiveEvent) => void, private onStatus: (s: FeedStatus) => void) {}

  start() { this.stopped = false; this.connect(); }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.ws?.close();
    this.onStatus("closed");
  }

  private connect() {
    const t = tokenStore.get();
    if (!t || this.stopped) return;
    this.onStatus(this.attempt === 0 ? "connecting" : "reconnecting");
    const after = this.lastSeq !== null ? `&after_seq=${this.lastSeq}` : "";
    const ws = new WebSocket(`${wsBase()}/api/ws/clinic?token=${encodeURIComponent(t.access)}${after}`);
    this.ws = ws;
    ws.onopen = () => { this.attempt = 0; this.onStatus("open"); };
    ws.onmessage = (m) => {
      const e = JSON.parse(m.data) as LiveEvent;
      if (e.type === "pong") return;
      // The server's counter went backwards: the API restarted. Start counting from its new value, or every later event looks already seen.
      if (e.type === "hello" && typeof e.seq === "number" && this.lastSeq !== null && e.seq < this.lastSeq) this.lastSeq = e.seq;
      if (typeof e.seq === "number" && e.type !== "hello") {
        if (this.lastSeq !== null && e.seq <= this.lastSeq) return; // already seen after a replay
        this.lastSeq = e.seq;
      } else if (e.type === "hello" && this.lastSeq === null) {
        this.lastSeq = e.seq;
      }
      this.onEvent(e);
    };
    ws.onclose = async (ev) => {
      if (this.stopped) return;
      if (ev.code === 4403) { this.onStatus("closed"); return; } // wrong role, retrying will not help
      if (ev.code === 4401 && !(await refreshTokens())) { this.onStatus("closed"); return; }
      const delay = Math.min(15000, 500 * 2 ** this.attempt++);
      this.onStatus("reconnecting");
      this.timer = setTimeout(() => this.connect(), delay);
    };
    ws.onerror = () => ws.close();
  }
}
