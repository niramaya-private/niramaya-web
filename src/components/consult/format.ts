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
