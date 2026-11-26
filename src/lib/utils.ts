import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge, taught the Niramaya scales.
 *
 * This is not optional configuration. Out of the box, tailwind-merge only
 * knows Tailwind's stock class names, so every one of our custom `text-*`
 * utilities looked like a colour to it, and it resolved the "conflict" by
 * silently deleting the font size:
 *
 *   twMerge("text-h1 text-ink")        -> "text-ink"      // 40px lost
 *   twMerge("text-input text-ink")     -> "text-ink"      // 16px lost
 *   twMerge("text-label text-dim")     -> "text-dim"      // 10px lost
 *   twMerge("text-caption text-dim-2") -> "text-dim-2"    // 13.5px lost
 *
 * The 16px one is the dangerous case: it is the iOS zoom guard on form fields.
 * Below 16px, iOS zooms the viewport on focus and throws the layout sideways
 * mid-sign-in. Losing it is a real bug, not a cosmetic one, and it fails
 * silently, in production, on one platform.
 *
 * The same blindness applied to the named spacing sizes. `chip` (32px), `track`
 * (16px), `rail` (232px), `gutter`, `panel`, `dock` and `agent` live in the preset's spacing scale, so tailwind-merge
 * did not know `h-chip` is a HEIGHT, and an override never removed it:
 *
 *   twMerge("h-chip w-chip h-22 w-22") -> "h-chip w-chip h-22 w-22"  // both stay
 *
 * Which of the two the browser then used came down to the order Tailwind wrote
 * them into the stylesheet, so `IconButton className="h-22 w-22"` rendered at
 * 30px or 22px by accident of CSS order, never on purpose. The scale below is
 * how the merge learns them, and the custom durations, grid tracks, tracking
 * and animation follow for the same reason.
 *
 * `input` is genuinely ambiguous: it is a font size in our scale AND a colour
 * in shadcn's variable bridge. We resolve it as a size, which is how the app
 * uses it.
 */
const FONT_SIZES = [
  "xs",
  "micro",
  "label",
  "meta",
  "caption",
  "body-s",
  "body",
  "input",
  "h4",
  "h3",
  "h2",
  "h1",
  "figure-2",
  "figure-1",
  "wordmark",
] as const;

const COLORS = [
  "bg",
  "ink",
  "rule",
  "ink-wash",
  "surface",
  "line",
  "rail",
  "rail-ink",
  "rail-dim",
  "rail-wash",
  "hero-field",
  "dim",
  "dim-2",
  "focus",
  "alert",
  "bucket-fixed",
  "bucket-invest",
  "bucket-savings",
  "bucket-guiltfree",
  // shadcn variable bridge
  "background",
  "foreground",
  "border",
  "ring",
  "primary",
  "secondary",
  "muted",
  "accent",
  "destructive",
  "card",
  "popover",
] as const;

const RADII = ["xs", "sm", "md", "lg", "panel", "pill"] as const;
const BORDER_WIDTHS = ["hair", "panel", "tether", "icon", "focus", "display", "core"] as const;
const SHADOWS = ["overlay", "none"] as const;
const MAX_WIDTHS = ["narrow", "form", "prose", "page-reading", "page-dash", "page-reading-dock", "page-dash-dock"] as const;
// The named sizes in the preset's `spacing` scale (the numeric rungs are already understood).
const SPACINGS = ["gutter", "panel", "dock", "chip", "track", "rail", "agent", "card"] as const;
const DURATIONS = ["press", "hover", "tooltip", "dropdown", "drawer", "modal"] as const;
const GRID_COLUMNS = ["row", "row-tether"] as const;
const TRACKINGS = ["disp", "num", "label", "micro"] as const;

export const cn = (() => {
  const twMerge = extendTailwindMerge({
    extend: {
      theme: { spacing: [...SPACINGS] },
      classGroups: {
        "font-size": [{ text: [...FONT_SIZES] }],
        "text-color": [{ text: [...COLORS] }],
        "bg-color": [{ bg: [...COLORS] }],
        "border-color": [{ border: [...COLORS] }],
        "border-w": [{ border: [...BORDER_WIDTHS] }],
        // Directional widths too. `border-r-panel` is how a one-sided 1.5px
        // rule is drawn: writing `border-r border-panel` instead sets 1.5px on
        // ALL FOUR sides, because `border-panel` is the all-sides utility. That
        // mistake draws three phantom hairlines and is nearly invisible against
        // a panel that already has a border.
        "border-w-t": [{ "border-t": [...BORDER_WIDTHS] }],
        "border-w-r": [{ "border-r": [...BORDER_WIDTHS] }],
        "border-w-b": [{ "border-b": [...BORDER_WIDTHS] }],
        "border-w-l": [{ "border-l": [...BORDER_WIDTHS] }],
        rounded: [{ rounded: [...RADII] }],
        shadow: [{ shadow: [...SHADOWS] }],
        "max-w": [{ "max-w": [...MAX_WIDTHS] }],
        "outline-color": [{ outline: [...COLORS] }],
        duration: [{ duration: [...DURATIONS] }],
        "grid-cols": [{ "grid-cols": [...GRID_COLUMNS] }],
        tracking: [{ tracking: [...TRACKINGS] }],
        animate: [{ animate: ["chip-pulse"] }],
        ease: [{ ease: ["drawer"] }],
      },
    },
  });

  return (...inputs: ClassValue[]) => twMerge(clsx(inputs));
})();

/**
 * The keyboard focus ring, spelled out on a control.
 *
 * The global `:focus-visible` rule in globals.css already draws exactly this
 * (2.5px, --focus, 3px outward), so on most elements it is redundant. It is
 * kept on fields and scroll regions on purpose, as the "equivalent
 * replacement" that makes it safe for a component to override or reset the
 * outline without ever leaving a control ringless. Kept in ONE place so the
 * copies cannot drift; it stays a whole literal here because Tailwind only
 * emits classes it can read in full.
 */
export const FOCUS_RING =
  "focus-visible:outline-focus focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px]";
