"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { postSse } from "@/lib/sse";
import type { Reply, Step } from "@/components/agent/parts";

export interface AgentTurn { role: "user" | "assistant"; text: string; reply?: Reply; steps?: Step[] }

/**
 * Ask the agent one question at a time and keep the conversation: the steps stream in as they happen, the answer
 * arrives with its sources, and the plain chat route is the fallback when streaming is not available.
 * `scope` is merged into every request (the open patient, for instance).
 */
export function useAgentRun(scope: Record<string, unknown> = {}) {
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Step[]>([]);
  const [error, setError] = useState<unknown>(null);
  const abort = useRef<AbortController | null>(null);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  useEffect(() => () => abort.current?.abort(), []);

  const reset = useCallback(() => { abort.current?.abort(); setTurns([]); setLive([]); setBusy(false); setError(null); }, []);

  const send = useCallback(async (text: string, language: string): Promise<Reply | null> => {
    const message = text.trim();
    if (!message) return null;
    setError(null); setBusy(true); setLive([]);
    const history = turnsRef.current.slice(-6).map((x) => ({ role: x.role, content: x.text }));
    setTurns((p) => [...p, { role: "user", text: message }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const body = { message, language, history, ...scopeRef.current };
    const steps: Step[] = [];
    let reply: Reply | null = null;
    try {
      try {
        for await (const ev of postSse("/api/agent/run", body, ctl.signal)) {
          if (ev.type === "step") {
            if (ev.name === "provider") continue;
            steps.forEach((s) => { s.done = true; });
            steps.push({ name: String(ev.name), detail: ev.detail ? String(ev.detail) : undefined, done: false, ok: ev.ok !== false });
            setLive(steps.map((s) => ({ ...s })));
          } else if (ev.type === "answer") reply = ev as unknown as Reply;
          else if (ev.type === "error") throw new ApiError(String(ev.code ?? "UNKNOWN"), String(ev.message ?? ""), 500);
        }
      } catch (x) {
        if (ctl.signal.aborted) return null;
        const missing = x instanceof ApiError && (x.status === 404 || x.status === 405 || x.status === 501 || x.code === "NETWORK_ERROR" || x.status >= 500);
        if (!missing || reply) throw x;
      }
      if (!reply) reply = (await api<Reply>("/api/agent/chat", { body: { message, language, history, ...scopeRef.current } })).data;
      steps.forEach((s) => { s.done = true; });
      const r = reply;
      setTurns((p) => [...p, { role: "assistant", text: r.answer, reply: { ...r, sources: r.sources ?? [] }, steps: steps.length ? steps : r.steps?.map((s) => ({ ...s, done: true })) }]);
      return r;
    } catch (x) { if (!ctl.signal.aborted) setError(x); return null; }
    finally { setBusy(false); setLive([]); }
  }, []);

  return { turns, busy, live, error, send, reset };
}
