/**
 * Sorted · the shared look of every control, menu and overlay
 *
 * One list of class strings so a filter trigger, a select, a popover panel, a
 * dialog and a toast all draw their edges the same way. Whole strings, not
 * built from fragments, because Tailwind finds classes by scanning source text.
 *
 * Control height is 40px on a desktop and 44px on a phone. Text is 14.5px, and
 * 16px on a phone where a field smaller than that makes iOS zoom the page.
 */

/** A text field, select or date field. Pill, hairline, outward focus ring comes from the caller. */
export const FIELD =
  "w-full rounded-pill border-panel border-ink bg-surface px-18 py-8 text-ink " +
  "min-h-[40px] max-sm:min-h-[44px] font-sans max-sm:text-input sm:text-body-s " +
  "placeholder:text-dim transition-[border-color,background-color] duration-hover ease-out";

/** A button that opens a menu or toggles a panel (filters, view, more). */
export const TRIGGER =
  "inline-flex min-h-[40px] max-sm:min-h-[44px] items-center gap-8 whitespace-nowrap rounded-pill " +
  "border-panel border-ink bg-surface px-18 font-sans text-body-s font-semibold text-ink " +
  "transition-colors duration-hover ease-out hover:bg-ink-wash";

/** The same trigger while its panel is open or a filter behind it is set. */
export const TRIGGER_ON = "bg-ink-wash !border-ink";

/** The floating panel under a trigger: a menu, a picker. Hairline, soft lift, no offset shadow. */
export const MENU_PANEL =
  "rounded-panel border-hair border-rule bg-surface p-8 " +
  "shadow-[0_14px_36px_-18px_rgb(26_26_26/0.34)]";

/** One choice in a menu: a full-width row, 40px (44px on a phone), washes on hover. */
export const MENU_ROW =
  "flex w-full min-h-[40px] max-sm:min-h-[44px] items-center gap-12 rounded-[14px] px-10 " +
  "text-left font-sans text-body-s text-ink transition-colors duration-hover ease-out " +
  "hover:bg-ink-wash";

/** The small caption that heads a menu or a filter group. */
export const MENU_CAPTION = "m-0 px-10 pb-4 pt-6 font-sans text-caption font-semibold text-dim-2";

/** An active-filter chip: 32px, wash fill, hairline, the remove cross inside it. */
export const CHIP =
  "tap inline-flex h-[32px] items-center gap-8 rounded-pill border-panel border-ink bg-ink-wash " +
  "pl-12 pr-10 font-sans text-caption font-medium text-ink transition-colors duration-hover " +
  "ease-out hover:bg-surface";
