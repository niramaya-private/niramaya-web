import type { Lang } from "@/i18n";

/** Dates through the locale formatter, never string concatenation. */
export const fmtDate = (lang: Lang, iso: string) => new Date(iso).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Elapsed time as m:ss or h:mm:ss. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

/** The key the server uses for an item, so a source chip can find its transcript lines. */
export const ikey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const medKey = (m: { generic?: string | null; name: string }) => ikey(m.generic || m.name);

import type { DraftData, RiskFlag, RiskReport } from "@/lib/types";

const TEXT_SECTIONS = ["complaints", "history", "examination", "diagnosis", "advice", "tests"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const medFields = (m: DraftData["medicines"][number]) => [m.name, m.dose_text || null, m.times, m.duration_days, m.food, m.action, m.instructions || null, m.route || null, !!m.prn, !!m.ongoing];

/** Every item as section:key, the same keys the server uses, so an edit can say exactly which items it touched. */
export function draftRefs(d: DraftData): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const s of TEXT_SECTIONS) for (const x of d[s] ?? []) out.set(`${s}:${ikey(x)}`, x);
  for (const m of d.medicines) out.set(`medicines:${medKey(m)}`, medFields(m));
  for (const p of d.procedures ?? []) out.set(`procedures:${p.procedure_id ?? ikey(p.name)}`, p.name);
  out.set("follow_up:follow_up", d.follow_up_days ?? null);
  return out;
}

/** What changed between two copies of the draft: items added, removed or edited, plus the follow up. */
export function touchedBetween(a: DraftData, b: DraftData): string[] {
  const x = draftRefs(a), y = draftRefs(b);
  const out: string[] = [];
  for (const [k, v] of y) if (!x.has(k) || !same(x.get(k), v)) out.push(k);
  for (const k of x.keys()) if (!y.has(k)) out.push(k);
  return out;
}

/** Two flags that say exactly the same thing about the same subject are one line for the doctor. The first stays; the others ride along as aliases,
 * so a reason written once is recorded against every key the server holds. */
export function foldReport(r: RiskReport): RiskReport {
  const seen = new Map<string, RiskFlag>();
  const flags: RiskFlag[] = [];
  const alias = new Map<string, string>();
  for (const f of r.flags) {
    // a medicine alert is the same sentence whichever of the patient's conditions raised it (ckd, kidney), so its why is not part of the identity
    const id = [f.kind, f.subject ?? "", f.severity, f.title.trim().toLowerCase(), f.kind === "medicine" ? "" : f.why.trim().toLowerCase()].join("|");
    const first = seen.get(id);
    if (!first) { const x = { ...f, aliases: [] as string[] }; seen.set(id, x); flags.push(x); continue; }
    first.aliases!.push(f.key); alias.set(f.key, first.key);
    if (f.why.trim() && !first.why.toLowerCase().split("; ").includes(f.why.trim().toLowerCase())) first.why = `${first.why}; ${f.why}`;
    first.requires_reason = first.requires_reason || f.requires_reason;
    first.override = first.override ?? f.override;
  }
  const fold = (keys: string[]) => [...new Set(keys.map((k) => alias.get(k) ?? k))];
  return { ...r, flags, open: fold(r.open), waiting_review: fold(r.waiting_review), blocking: fold(r.blocking) };
}
