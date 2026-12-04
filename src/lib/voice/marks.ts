/**
 * Latency marks for one spoken turn, in the browser. `mark("stop")` starts a turn; the rest are measured from it.
 * Everything is a performance.mark (visible in devtools, named `voice:<step>`), and in development a table of the steps
 * is printed once the first sound is heard. `window.__voice` holds the last turn for anyone who wants the numbers.
 */
export type Step = "stop" | "final" | "run_sent" | "first_step" | "spoken" | "answer" | "tts_request" | "tts_first_byte" | "first_audio";
const ORDER: Step[] = ["stop", "final", "run_sent", "first_step", "spoken", "answer", "tts_request", "tts_first_byte", "first_audio"];
let turn: Partial<Record<Step, number>> = {};

export function mark(step: Step, detail?: Record<string, unknown>) {
  if (typeof performance === "undefined") return;
  if (step === "stop") turn = {};
  if (turn[step] !== undefined && step !== "stop") return; // the first sentence's numbers are the ones that matter
  turn[step] = performance.now();
  try { performance.mark(`voice:${step}`, detail ? { detail } : undefined); } catch { /* marks are optional */ }
  (window as unknown as { __voice?: unknown }).__voice = snapshot();
  if (step === "first_audio" && process.env.NODE_ENV !== "production") console.table(snapshot().rows);
}

export function snapshot() {
  const t0 = turn.stop;
  const rows = ORDER.filter((s) => turn[s] !== undefined).map((s) => ({ step: s, ms_from_stop: t0 === undefined ? null : Math.round((turn[s] as number) - t0) }));
  return { rows, marks: { ...turn } };
}
