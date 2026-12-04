/**
 * Keyboard shortcuts: the pure half (no React, no DOM beyond reading an
 * element's own properties), so key matching, sequences and fuzzy ranking are
 * tested without a browser.
 *
 * A BINDING IS A STRING. `"mod+k"`, `"?"`, `"g d"` (a sequence: G, then D),
 * `"escape"`. `mod` is Command on a Mac and Control everywhere else, so one
 * binding means the platform's own convention on each. Every binding and every
 * key press is reduced to the same canonical token (`mod+alt+shift+key`), and
 * matching is then plain string comparison.
 *
 * SHIFT IS IGNORED ON SYMBOLS. `?` is Shift+/ on a US layout and a different
 * chord on others, but the browser reports `key: "?"` on all of them, so a
 * binding of `"?"` matches however the person had to type it. On letters and
 * named keys Shift still counts: Shift+X is not X.
 */

export type Platform = "mac" | "other";

const MODIFIER_ORDER = ["mod", "ctrl", "meta", "alt", "shift"] as const;
const MODIFIER_KEYS = new Set([
  "meta",
  "control",
  "shift",
  "alt",
  "altgraph",
  "capslock",
  "fn",
  "os",
]);
const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
  return: "enter",
  " ": "space",
  spacebar: "space",
};

/** Reads the platform once. iPads report "MacIntel", which is what we want: they have a Command key. */
export function detectPlatform(
  nav: { platform?: string; userAgent?: string } | undefined = globalThis.navigator
): Platform {
  const source = `${nav?.platform ?? ""} ${nav?.userAgent ?? ""}`;
  return /Mac|iPhone|iPad|iPod/i.test(source) ? "mac" : "other";
}

function normaliseKeyName(key: string): string {
  const lower = key.toLowerCase();
  return KEY_ALIASES[lower] ?? lower;
}

/** A single printable character that is not a letter or digit: `?`, `/`, `[`. */
function isSymbol(key: string): boolean {
  return key.length === 1 && !/[a-z0-9]/.test(key);
}

/** `"Shift+Mod+K"` becomes `"mod+shift+k"`. Throws on an empty chord, which is a typo in code. */
export function canonicalChord(chord: string): string {
  // A chord of just "+" is the plus key; otherwise "+" separates parts.
  const parts =
    chord === "+"
      ? ["+"]
      : chord
          .split("+")
          .map((p) => p.trim())
          .filter(Boolean);
  if (parts.length === 0) throw new Error(`Empty shortcut chord in "${chord}"`);
  const key = normaliseKeyName(parts[parts.length - 1]);
  const mods = new Set(parts.slice(0, -1).map((p) => p.toLowerCase()));
  const ordered = MODIFIER_ORDER.filter((m) => mods.has(m) && !(m === "shift" && isSymbol(key)));
  return [...ordered, key].join("+");
}

/** `"g  D"` becomes `"g d"`: a sequence of canonical chords separated by one space. */
export function canonicalSequence(keys: string): string {
  return keys.trim().split(/\s+/).map(canonicalChord).join(" ");
}

export interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** The canonical token for a key press, or null for a bare modifier (pressing Shift on its own). */
export function tokenFromEvent(e: KeyLike, platform: Platform): string | null {
  if (!e.key) return null;
  const key = normaliseKeyName(e.key);
  if (MODIFIER_KEYS.has(key) || key === "dead" || key === "unidentified") return null;
  const parts: string[] = [];
  if (platform === "mac" ? e.metaKey : e.ctrlKey) parts.push("mod");
  // The "other" system modifier (Control on a Mac, the Windows key elsewhere)
  // is kept distinct so Control+K on a Mac does not open what Command+K does.
  if (platform === "mac" ? e.ctrlKey : e.metaKey) parts.push(platform === "mac" ? "ctrl" : "meta");
  if (e.altKey) parts.push("alt");
  if (e.shiftKey && !isSymbol(key)) parts.push("shift");
  parts.push(key);
  return parts.join("+");
}

/**
 * One key press against the bindings currently live.
 *
 * `buffer` is the sequence typed so far (`["g"]` after G). A press that
 * continues a sequence waits (`buffer` grows); one that completes it runs. A
 * press that fits nothing is judged again on its own, so G followed by J (not
 * a sequence) still moves down the list instead of being swallowed.
 *
 * A prefix wins over a single-key binding of the same key: with `"g d"` bound,
 * a lone `"g"` binding could never be reached without a timeout guessing what
 * the person meant, so the two are simply not combined anywhere in the app.
 */
export function resolveKeyPress(
  sequences: readonly string[],
  buffer: readonly string[],
  token: string
): { run: string | null; buffer: string[] } {
  if (buffer.length > 0) {
    const attempt = [...buffer, token].join(" ");
    if (sequences.includes(attempt)) return { run: attempt, buffer: [] };
    if (sequences.some((s) => s.startsWith(`${attempt} `)))
      return { run: null, buffer: [...buffer, token] };
  }
  if (sequences.some((s) => s.startsWith(`${token} `))) return { run: null, buffer: [token] };
  if (sequences.includes(token)) return { run: token, buffer: [] };
  return { run: null, buffer: [] };
}

const NON_TEXT_INPUTS = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "image",
  "file",
  "color",
  "range",
]);

/**
 * Whether a key press here is typing rather than a command.
 *
 * A checkbox or a button is not somewhere a person types, so J still moves
 * down a list after ticking a row's box. Text inputs, textareas, selects
 * (which type-to-find an option) and anything contenteditable are.
 */
export function isEditableElement(el: Element | null | undefined): boolean {
  if (!el || typeof (el as HTMLElement).tagName !== "string") return false;
  const html = el as HTMLElement;
  if (html.isContentEditable) return true;
  const tag = html.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT")
    return !NON_TEXT_INPUTS.has(((html as HTMLInputElement).type || "text").toLowerCase());
  return false;
}

const KEY_LABELS: Record<string, { mac: string; other: string }> = {
  mod: { mac: "⌘", other: "Ctrl" },
  ctrl: { mac: "⌃", other: "Ctrl" },
  meta: { mac: "⌘", other: "Win" },
  alt: { mac: "⌥", other: "Alt" },
  shift: { mac: "⇧", other: "Shift" },
  escape: { mac: "Esc", other: "Esc" },
  enter: { mac: "Enter", other: "Enter" },
  space: { mac: "Space", other: "Space" },
  arrowup: { mac: "↑", other: "↑" },
  arrowdown: { mac: "↓", other: "↓" },
  arrowleft: { mac: "←", other: "←" },
  arrowright: { mac: "→", other: "→" },
  tab: { mac: "Tab", other: "Tab" },
  backspace: { mac: "⌫", other: "Backspace" },
};

/**
 * What to print on the keycaps: one array per chord in the sequence, one label
 * per key in the chord. `"mod+k"` is `[["⌘", "K"]]` on a Mac and
 * `[["Ctrl", "K"]]` elsewhere; `"g d"` is `[["G"], ["D"]]`.
 */
export function shortcutKeycaps(keys: string, platform: Platform): string[][] {
  return canonicalSequence(keys)
    .split(" ")
    .map((chord) =>
      (chord === "+" ? ["+"] : chord.split("+")).map((part) => {
        const label = KEY_LABELS[part];
        if (label) return label[platform];
        return part.length === 1
          ? part.toUpperCase()
          : part.charAt(0).toUpperCase() + part.slice(1);
      })
    );
}

/** The same in words, for a tooltip or `title`: "G then D", "⌘K", "Ctrl+K". */
export function describeShortcut(keys: string, platform: Platform): string {
  return shortcutKeycaps(keys, platform)
    .map((caps) => caps.join(platform === "mac" ? "" : "+"))
    .join(" then ");
}

// ─── fuzzy search ─────────────────────────────────────────────────────────────

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * How well `term` matches `text`, or null when it does not.
 *
 * A substring beats a scattered match, and one at a word's start beats one in
 * the middle (so "tax" ranks Tax above "Syntax"). Failing a substring, the
 * letters may be spread out in order ("trns" finds Transactions), scored down
 * for every gap so a tight match still outranks a loose one.
 */
export function fuzzyScore(term: string, text: string): number | null {
  const q = fold(term.trim());
  if (!q) return 0;
  const t = fold(text);
  const at = t.indexOf(q);
  if (at !== -1) {
    const wordStart = at === 0 || /[\s\-_/·(]/.test(t[at - 1]);
    return (
      100 +
      (wordStart ? 40 : 0) +
      (at === 0 ? 20 : 0) -
      Math.min(at, 30) +
      (q.length === t.length ? 30 : 0)
    );
  }
  let score = 0;
  let from = 0;
  let previous = -2;
  for (const ch of q) {
    if (ch === " ") continue;
    const found = t.indexOf(ch, from);
    if (found === -1) return null;
    const wordStart = found === 0 || /[\s\-_/·(]/.test(t[found - 1]);
    score += found === previous + 1 ? 6 : wordStart ? 4 : 1;
    score -= Math.min(found - from, 8) * 0.5;
    previous = found;
    from = found + 1;
  }
  return score;
}

/**
 * Items whose label or keywords match every word of the query, best first.
 * Ties keep the order the items were given in, which is the order they are
 * meant to be read in when nothing is typed.
 */
export function rankByQuery<T>(
  items: readonly T[],
  query: string,
  fields: (item: T) => string[]
): T[] {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...items];
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((item, index) => {
    const haystacks = fields(item);
    let total = 0;
    for (const term of terms) {
      let best = -Infinity;
      for (let i = 0; i < haystacks.length; i++) {
        const s = fuzzyScore(term, haystacks[i]);
        // The label is the first field: a hit there counts for more than a keyword.
        if (s !== null) best = Math.max(best, i === 0 ? s + 15 : s);
      }
      if (best === -Infinity) return;
      total += best;
    }
    scored.push({ item, score: total, index });
  });
  return scored.sort((a, b) => b.score - a.score || a.index - b.index).map((s) => s.item);
}

/**
 * Whether focus sits in an open disclosure (a popover, a menu) or on the
 * button that opened it. Escape there belongs to that popup, which closes
 * itself; a list clearing its selection on the same press would be a surprise.
 */
export function isInsideOpenPopup(el: Element | null | undefined): boolean {
  if (!el || typeof el.closest !== "function") return false;
  if (el.closest('[aria-expanded="true"][aria-controls]')) return true;
  const doc = el.ownerDocument;
  return Array.from(doc.querySelectorAll('[aria-expanded="true"][aria-controls]')).some(
    (trigger) => {
      const panel = doc.getElementById(trigger.getAttribute("aria-controls") ?? "");
      return Boolean(panel && panel.contains(el));
    }
  );
}
