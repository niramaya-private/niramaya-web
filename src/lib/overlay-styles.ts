/**
 * the shared look of every control, menu and overlay
 *
 * One list of class strings so a field, a filter trigger, a menu, a dialog and a toast all draw their edges the same
 * way. Whole strings, not built from fragments, because Tailwind finds classes by scanning source text.
 *
 * Sizes: a field, a trigger and a menu row are 40px tall (control-md); a chip and an icon button are 32px
 * (control-sm); the primary call to action is 48px (control-lg). Text in controls is 14px (body-s).
 */

/** A text field, select or date field. Pill, hairline, outward focus ring comes from the caller. */
export const FIELD =
  "w-full min-h-40 rounded-pill border-panel border-ink bg-surface px-16 py-8 text-ink " +
  "font-sans text-body-s placeholder:text-dim-2 transition-[border-color,background-color] duration-hover ease-out";

/** A button that opens a menu or toggles a panel (filters, view, more). */
export const TRIGGER =
  "inline-flex h-40 items-center gap-8 whitespace-nowrap rounded-pill " +
  "border-panel border-ink bg-surface px-16 font-sans text-body-s font-semibold text-ink " +
  "transition-colors duration-hover ease-out hover:bg-ink-wash";

/** The same trigger while its panel is open or a filter behind it is set. */
export const TRIGGER_ON = "bg-ink-wash !border-ink";

/** The floating panel under a trigger: a menu, a picker. Hairline and the one overlay shadow. */
export const MENU_PANEL = "rounded-lg border-hair border-rule bg-surface p-8 shadow-overlay";

/** One choice in a menu: a full-width row, 40px, washes on hover. */
export const MENU_ROW =
  "flex w-full min-h-40 items-center gap-12 rounded-md px-12 " +
  "text-left font-sans text-body-s text-ink transition-colors duration-hover ease-out " +
  "hover:bg-ink-wash";

/** The small caption that heads a menu or a filter group. */
export const MENU_CAPTION = "m-0 px-12 pb-4 pt-8 font-sans text-caption font-semibold text-dim-2";

/** An active-filter chip: 32px, wash fill, hairline, the remove cross inside it. */
export const CHIP =
  "tap inline-flex h-32 items-center gap-8 rounded-pill border-panel border-ink bg-ink-wash " +
  "pl-12 pr-8 font-sans text-caption font-medium text-ink transition-colors duration-hover " +
  "ease-out hover:bg-surface";
