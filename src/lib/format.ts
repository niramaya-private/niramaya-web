/** Locale-aware time helpers. Dates and numbers always go through Intl, never string concatenation. */

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];

export function timeAgo(iso: string | number, lang: string, now = Date.now()): string {
  const secs = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "always", style: "short" });
  for (const [unit, size] of UNITS) {
    if (Math.abs(secs) >= size) return rtf.format(Math.trunc(secs / size), unit);
  }
  return rtf.format(Math.min(0, secs), "second");
}

export const STALE_MS = 24 * 3600 * 1000;
export const isStale = (iso: string, now = Date.now()) => now - new Date(iso).getTime() > STALE_MS;

export const fmtDate = (iso: string | number, lang: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(iso).toLocaleDateString(lang, opts);
export const fmtTime = (iso: string | number, lang: string) =>
  new Date(iso).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
