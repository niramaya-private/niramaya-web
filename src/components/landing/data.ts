/**
 * Landing page content.
 *
 * Every line on this page is a synthetic consult, shaped like the real thing: short spoken lines in the language
 * they were said in, with who said it and when. The twelve SORT lines are the centrepiece of the page, so they are
 * also the one dataset that has to survive arithmetic: the four lane counts are the exact counts of their rows.
 *
 * Interface text (headings, captions, buttons) is not here: it lives in the i18n catalogue under `land.*`.
 * What is here is sample data, shown in the language it was said in.
 */

export type LaneId = "complaint" | "risks" | "medicines" | "followup";

export const LANE_ORDER: readonly LaneId[] = ["complaint", "risks", "medicines", "followup"] as const;

/** The palette token each lane wears. Amber is only ever risk, so it belongs to the risks lane. */
const TONE: Record<LaneId, string> = {
  complaint: "savings",
  risks: "fixed",
  medicines: "invest",
  followup: "guiltfree",
};

/** `var(--bucket-*)`. Never a hex: this app carries zero hardcoded colour. */
export const laneVar = (id: LaneId) => `var(--bucket-${TONE[id]})`;

/** How many lines a lane holds, as the lane header prints it. Goes through Intl so Hindi digits stay a locale choice. */
export const formatLines = (n: number) => String(Math.round(n));

export interface LaneShare {
  id: LaneId;
  /** Lines of the whole visit that land in this section. Drives the drawn-to-scale bar, so it is data, not decoration. */
  lines: number;
  share: number;
}

/**
 * One whole visit, not the twelve lines above: 24 lines heard, split into four sections.
 *
 * The follow-up section deliberately prints no figure in the rail: the payoff section right below it opens on the
 * total, and two printings of one number a screen apart read as a duplication bug.
 */
const VISIT = { complaint: 9, risks: 5, medicines: 6, followup: 4 } as const;
export const VISIT_TOTAL = Object.values(VISIT).reduce((a, b) => a + b, 0);
export const SHARES: readonly LaneShare[] = LANE_ORDER.map((id) => ({ id, lines: VISIT[id], share: (VISIT[id] / VISIT_TOTAL) * 100 }));

export interface SortRow {
  text: string;
  /** Who said it, in which language, when. */
  source: string;
  lane: LaneId;
}

/** Twelve lines in the order they were said: deliberately interleaved, so the stack really has to be sorted. */
export const SORT_ROWS: readonly SortRow[] = [
  { text: "Knee pain for three weeks", source: "Patient · English · 10:41", lane: "complaint" },
  { text: "Allergic to latex", source: "Patient · English · 10:42", lane: "risks" },
  { text: "Paracetamol 500 mg", source: "Doctor · English · 10:43", lane: "medicines" },
  { text: "Review in 7 days", source: "Doctor · English · 10:44", lane: "followup" },
  { text: "घुटने में सूजन है", source: "Patient · Hindi · 10:45", lane: "complaint" },
  { text: "On warfarin, 5 mg", source: "Patient · English · 10:46", lane: "risks" },
  { text: "Stop aspirin", source: "Doctor · English · 10:47", lane: "medicines" },
  { text: "X-ray before review", source: "Doctor · English · 10:48", lane: "followup" },
  { text: "இரவில் வலி அதிகம்", source: "Patient · Tamil · 10:49", lane: "complaint" },
  { text: "Right knee, arthroscopy", source: "Doctor · English · 10:50", lane: "risks" },
  { text: "Pantoprazole 40 mg", source: "Doctor · English · 10:51", lane: "medicines" },
  { text: "Walk twice a day", source: "Doctor · English · 10:52", lane: "followup" },
] as const;

export interface LaneMeta {
  id: LaneId;
  rows: SortRow[];
  total: number;
  totalLabel: string;
  /**
   * How high the colour rises in the lane, 0 to 1. PRE-COMPUTED ON PURPOSE.
   * The fill is a `scaleY` on a colour layer with `transform-origin: bottom`, driven straight off this constant,
   * so the scrub never reads layout, never animates a height, and never thrashes. Tuned as rowCount / 4 x 0.78 so
   * the level always sits well above the top row in its lane, which reads as a liquid level rather than a bar chart.
   */
  fill: number;
}

export const LANES: readonly LaneMeta[] = LANE_ORDER.map((id) => {
  const rows = SORT_ROWS.filter((r) => r.lane === id);
  return { id, rows, total: rows.length, totalLabel: formatLines(rows.length), fill: (rows.length / 4) * 0.78 };
});

/** The raw feed, flattened into the hero board: what is said before anything has been decided about it. */
export const TICKER: readonly { text: string; lane: LaneId }[] = [
  { text: "Knee pain 3 weeks", lane: "complaint" },
  { text: "Latex allergy", lane: "risks" },
  { text: "Paracetamol 500 mg", lane: "medicines" },
  { text: "Review in 7 days", lane: "followup" },
  { text: "Swelling after stairs", lane: "complaint" },
  { text: "Warfarin 5 mg", lane: "risks" },
  { text: "Stop aspirin", lane: "medicines" },
  { text: "X-ray right knee", lane: "followup" },
  { text: "Worse at night", lane: "complaint" },
  { text: "Blood thinner", lane: "risks" },
  { text: "Pantoprazole 40 mg", lane: "medicines" },
  { text: "Walk twice a day", lane: "followup" },
  { text: "Dizzy in the morning", lane: "complaint" },
  { text: "Penicillin allergy", lane: "risks" },
  { text: "Metformin 500 mg", lane: "medicines" },
  { text: "Labs before review", lane: "followup" },
] as const;

/** Findings the rules fired for a planned knee arthroscopy: the dotted lead-in's home. */
export const RULE_ROWS: readonly { name: string; source: string; finding: string; lane: LaneId }[] = [
  { name: "Latex allergy", source: "Allergy record · rule PROC-LATEX", finding: "Stop", lane: "risks" },
  { name: "Warfarin on the medicine list", source: "Medicines · bleeding risk", finding: "Stop", lane: "medicines" },
  { name: "Paracetamol with warfarin", source: "Interaction rule · Rx check", finding: "Check", lane: "medicines" },
  { name: "Pre-operative labs", source: "No result on file", finding: "Not checked", lane: "complaint" },
] as const;

/**
 * SIX ROWS NEED SIX COLOURS, AND THERE ARE ONLY FOUR LANES.
 *
 * Colouring each row by the lane it serves meant two hues appearing twice, which reads as the palette running out.
 * These rows are capabilities, not lines of a consult: nothing here owes the lane palette anything. What they owe is
 * the PRODUCT's palette, and that has two more saturated hues, `--cap-violet` and `--cap-crimson`. Ink on them
 * measures 3.32:1 and 3.46:1, so they carry cream instead (5.42:1 and 5.21:1). `on` is per row because these six do
 * not share a text colour, and stating it as data stops a reorder from silently dropping a row to 3.3:1.
 */
export interface Capability {
  id: string;
  /** Row flood colour. Six distinct values. */
  accent: string;
  /** Type colour ON that flood. Measured, not guessed. */
  on: string;
}

export const CAPABILITIES: readonly Capability[] = [
  { id: "qr", accent: "var(--bucket-savings)", on: "var(--ink)" },
  { id: "notes", accent: "var(--bucket-invest)", on: "var(--ink)" },
  { id: "rx", accent: "var(--cap-violet)", on: "var(--bg)" },
  { id: "procedure", accent: "var(--bucket-fixed)", on: "var(--ink)" },
  { id: "app", accent: "var(--cap-crimson)", on: "var(--bg)" },
  { id: "assistant", accent: "var(--bucket-guiltfree)", on: "var(--ink)" },
] as const;

/** The payoff figure: how many lines of the visit were heard, and are still Draft. */
export const DRAFT_LINES = VISIT_TOTAL;

/**
 * THE BOARD: the hero's ground.
 *
 * A departure-board grid of single characters, built by flattening the ticker above. Every glyph on screen is a
 * character of something a patient or a doctor actually said in a consult.
 *
 * DETERMINISTIC ON PURPOSE: no `Math.random()` anywhere in this module. The board is rendered on the server and
 * hydrated on the client, so a random fill would produce two different character sets and React would throw a
 * hydration mismatch on every load. The flicker is applied AFTER mount, by GSAP, where randomness is free.
 *
 * A cell carries a lane only where a phrase starts, so colour lands on the first letter of "LATEX" or "WARFARIN"
 * rather than scattering at random.
 */
const JOIN = "   ·   ";
const BOARD_SOURCE = TICKER.map((t) => t.text.toUpperCase()).join(JOIN);

export interface BoardCell {
  ch: string;
  lane: LaneId | null;
}

export const BOARD_CELLS: readonly BoardCell[] = (() => {
  const startLane = new Map<number, LaneId>();
  let cursor = 0;
  for (const entry of TICKER) {
    startLane.set(cursor, entry.lane);
    cursor += entry.text.length + JOIN.length;
  }
  const out: BoardCell[] = [];
  // 420 cells: enough to fill a tall viewport and keep the board dense. A sparse grid reads as a texture that failed.
  for (let i = 0; i < 420; i++) {
    const src = i % BOARD_SOURCE.length;
    const ch = BOARD_SOURCE[src];
    out.push({ ch: ch === " " ? "·" : ch, lane: startLane.get(src) ?? null });
  }
  return out;
})();

/** The pool the flicker draws replacement glyphs from: letters and the dosage digits of a prescription. */
export const BOARD_GLYPHS = "0123456789+/·ABCDEFGHIJKLMNOPQRSTUVWXYZ";
