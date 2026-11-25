"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";

/** Icon buttons and the "jump to the form" signpost for narrow screens. */

/**
 * Scrolls a form into view and focuses its first field. `JumpToFormButton`
 * wraps it for the page header; an empty state whose one action is "start
 * here" calls it directly, because that button hides itself at `xl`.
 */
export function jumpToForm(targetId: string) {
  const target = document.getElementById(targetId);
  if (!target) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  const field = target.querySelector<HTMLElement>(
    "input:not([type=hidden]):not([disabled]):not(.sr-only), select:not([disabled]), textarea:not([disabled])"
  );
  // preventScroll: focus must not fight the smooth scroll that is
  // already moving the form into view.
  field?.focus({ preventScroll: true });
}

/**
 * The page-header shortcut to a page's add form, for screens narrower than
 * `xl`.
 *
 * Below `xl` the `PinnedColumn` stops being a side column and stacks AFTER the
 * main list, so on a phone "Add a transaction" sits under a hundred rows of
 * history with nothing on screen saying it exists. This button is that
 * signpost: it scrolls the form into view and puts focus in its first field,
 * so a keyboard or screen-reader user lands where a sighted one is looking.
 * At `xl` and up the form is already beside the list, so it hides itself.
 */
export function JumpToFormButton({
  targetId,
  label,
  className,
}: {
  targetId: string;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => jumpToForm(targetId)}
      className={cn(
        "inline-flex items-center gap-8 rounded-pill border-panel border-ink bg-transparent px-18 py-8 max-sm:min-h-44",
        "font-sans text-caption font-semibold text-ink",
        "transition-colors duration-hover ease-out hover:bg-ink-wash xl:hidden",
        className
      )}
    >
      <Icon name="chevronDown" size={13} />
      {label}
    </button>
  );
}

/**
 * A small circular icon button: the row-level affordance.
 *
 * The ring stays 30px (or whatever a caller sizes it to) so a row keeps its
 * density, and `tap` gives it the invisible 44px hit area a thumb needs.
 */
export const IconButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }
>(function IconButton({ icon, label, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "tap grid h-chip w-chip flex-none place-items-center rounded-pill",
        "border-panel border-ink bg-transparent text-ink",
        "transition-colors duration-hover ease-out hover:bg-ink-wash",
        "disabled:cursor-default disabled:opacity-[.55]",
        className
      )}
      {...props}
    >
      <Icon name={icon} size={15} />
    </button>
  );
});
