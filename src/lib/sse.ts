import { ApiError, refreshTokens, tokenStore } from "./api";

export interface SseEvent { type: string; [k: string]: unknown }

/** POST and read a text/event-stream. Yields parsed events. A non-200 answer is thrown as an ApiError. */
export async function* postSse(path: string, body: unknown, signal?: AbortSignal, retry = true): AsyncGenerator<SseEvent> {
  const t = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", signal, headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t.access}` } : {}) }, body: JSON.stringify(body) });
  } catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (!res.ok || !res.body) {
    let e = { code: res.status >= 500 ? "SERVER_UNREACHABLE" : "UNKNOWN", message: "Something went wrong." };
    try { e = (await res.json()).error ?? e; } catch { /* not json */ }
    if (res.status === 401 && e.code === "TOKEN_EXPIRED" && retry && (await refreshTokens())) { yield* postSse(path, body, signal, false); return; }
    throw new ApiError(e.code, e.message, res.status);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = block.split("\n").find((l) => l.startsWith("data:"));
      if (data) { try { yield JSON.parse(data.slice(5).trim()) as SseEvent; } catch { /* skip a damaged frame */ } }
    }
  }
}
