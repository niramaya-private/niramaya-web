/**
 * Sorted · formatting
 *
 * One place for every rupee figure and every date the product prints.
 *
 * Rupees are Indian-grouped (lakh/crore), zero decimals: a personal tracker
 * reasons in whole rupees, and paise in a dense ledger is noise that costs two
 * characters of column width on every single row.
 *
 * Every figure is set in `--num` with `tabular-nums`. That is not decoration:
 * without tabular figures an amount column jitters as digits change and the
 * ledger stops being scannable down its right edge.
 */

const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/**
 * U+2212 MINUS SIGN, never the ASCII hyphen.
 *
 * `Intl` emits a plain hyphen-minus for a negative, and at mono figure sizes a
 * hyphen is visibly shorter than the true minus `formatSignedInr` sets. With
 * the two side by side (a ledger amount next to a total) the column read as if
 * one of them were a different glyph, because it was.
 */
function withTrueMinus(text: string): string {
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
}

/**
 * An amount kept to whole paise: 1234.567 becomes 1234.57. A typed balance can carry a
 * third decimal, and a balance is never a fraction of a paisa. Rounds away from zero on a
 * half, the same for a negative as for a positive.
 */
export function roundToPaise(amount: number): number {
  return (Math.sign(amount) * Math.round(Math.abs(amount) * 100)) / 100;
}

/** ₹42,18,650: the house format. Negative amounts keep their minus. */
export function formatInr(amount: number): string {
  return withTrueMinus(INR.format(amount));
}

const INR_PAISE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹333.33: a rupee amount with its paise, for a split where whole rupees would hide the remainder. */
export function formatInrPaise(amount: number): string {
  return withTrueMinus(INR_PAISE.format(amount));
}

/**
 * ₹28,000 with an explicit direction sign in front.
 *
 * Used only where direction is the point (an Upcoming row, a ledger amount).
 * The sign is a THIRD carrier of direction alongside the arrow glyph and the
 * chip fill, so direction survives greyscale and deuteranopia.
 *
 * Uses U+2212 MINUS SIGN, not a hyphen: at mono figure sizes a hyphen is
 * visibly shorter than the plus and the column looks misaligned.
 */
export function formatSignedInr(amount: number): string {
  const magnitude = INR.format(Math.abs(amount));
  if (amount < 0) return `−${magnitude}`;
  return `+${magnitude}`;
}

const COUNT = new Intl.NumberFormat("en-IN");

/**
 * 1,24,750: a plain count (rows, emails, tags), Indian-grouped like every rupee
 * figure so a count and an amount on one screen use the same commas.
 */
export function formatCount(count: number): string {
  return COUNT.format(count);
}

const PERCENT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** 32.5%: a rate, at most one decimal so a whole 40 does not print as 40.0. */
export function formatPercent(rate: number): string {
  return `${PERCENT.format(rate)}%`;
}

/** 4.0%: a magnitude that always shows its one decimal, so a column of them lines up. */
export function formatPercentFixed(pct: number): string {
  return `${pct.toFixed(1)}%`;
}

/**
 * +12.3% / −4.0%: a gain or loss with its direction in the sign (U+2212, like
 * `formatSignedInr`), and never a hue, so the direction survives greyscale.
 */
export function formatSignedPercent(pct: number): string {
  return `${pct >= 0 ? "+" : "−"}${formatPercentFixed(Math.abs(pct))}`;
}

/** 1,240.5: units, not money. Trims trailing zeros. */
export function formatUnits(units: number): string {
  return withTrueMinus(new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(units));
}

/** ₹1,842.55: a per-unit price, where paise genuinely matter. */
export function formatPrice(amount: number): string {
  return withTrueMinus(
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  );
}

/** 30 Aug 2026 */
export function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * `5:43 pm` (India time), for the moment a payment happened when the source knew it: an SMS or
 * email alert, or a card line on a statement. A bank statement lists only the day, so most rows
 * have no time and this is never called for them. Empty text for anything unreadable.
 */
export function formatTimeIst(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .replace(/\b(am|pm)\b/i, (m) => m.toLowerCase());
}

/** `15 Sept 2026`, with `, 5:43 pm` after it when the time of the payment is known. */
export function formatDateWithTime(date: string | Date, occurredAt?: string | null): string {
  const time = formatTimeIst(occurredAt);
  return time ? `${formatDate(date)}, ${time}` : formatDate(date);
}

/** Sun 30 Aug: for dense rows where the year is implied by context. */
export function formatDayMonth(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

/** 4 Sept: no weekday, no year. For a dense row where context supplies both. */
export function formatDayMonthShort(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d);
}

/** "13 Sept" for this year, "13 Sept 2025" otherwise: the year is noise in a dense column. */
export function formatDateCompact(value: string, now = new Date()): string {
  return new Date(value).getFullYear() === now.getFullYear()
    ? formatDayMonthShort(value)
    : formatDate(value);
}

/** `2026-08-30`: the value an `<input type="date">` wants. */
export function toDateInputValue(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today, in the shape `<input type="date">` wants. */
export function todayInputValue(): string {
  return toDateInputValue(new Date());
}

/**
 * "in 3 days" / "today" / "tomorrow" / "4 days ago".
 *
 * Whole days, computed on local midnights rather than on elapsed hours, so
 * something due at 23:00 tonight reads "today" and not "in 0 days".
 */
export function relativeDays(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(new Date())) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 1) return `in ${days} days`;
  return `${Math.abs(days)} days ago`;
}

/**
 * "just now" / "12 min ago" / "2 h ago", then whole days ("3 days ago").
 * For moments in the past, like when a price was last fetched; empty string
 * for an unparseable value so a caller can drop the label entirely.
 */
export function timeAgo(value: string | Date, now = Date.now()): string {
  const t = typeof value === "string" ? Date.parse(value) : value.getTime();
  if (Number.isNaN(t)) return "";
  const ms = Math.max(0, now - t);
  if (ms < 60_000) return "just now";
  if (ms < 60 * 60_000) return `${Math.floor(ms / 60_000)} min ago`;
  if (ms < 24 * 60 * 60_000) return `${Math.floor(ms / (60 * 60_000))} h ago`;
  return relativeDays(new Date(t));
}

/**
 * 4 Sep, 4:12 pm IST (the year joins in when it is not the current one).
 *
 * Gmail's moments (when it stopped, when it last synced) are stated in IST
 * whatever the browser's zone, the same way the API draws its month
 * boundaries: a person asking "since when?" is asking about their own day.
 */
export function formatDateTimeIst(value: string | Date, now = new Date()): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  const yearOf = (x: Date) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" }).format(x);
  const text = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    ...(yearOf(d) !== yearOf(now) ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${text.replace(/\b(am|pm)\b/i, (m) => m.toLowerCase())} IST`;
}

/**
 * The Indian financial year containing `date`, as `2026-27`.
 *
 * Mirrors api/src/lib/financialYear.ts exactly: April 1 to March 31, computed
 * on UTC parts, so the FY this pre-fills always matches what the backend would
 * compute for the same instant.
 */
export function financialYearFromDate(date: Date): string {
  const month = date.getUTCMonth();
  const year = date.getUTCFullYear();
  const startYear = month >= 3 ? year : year - 1;
  const endYearShort = ((startYear + 1) % 100).toString().padStart(2, "0");
  return `${startYear}-${endYearShort}`;
}

/** The current FY and the four before it, newest first. */
export function recentFinancialYears(count = 5): string[] {
  const now = new Date();
  return Array.from({ length: count }, (_, i) =>
    financialYearFromDate(new Date(Date.UTC(now.getUTCFullYear() - i, now.getUTCMonth(), 15)))
  );
}
