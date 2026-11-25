import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Sorted · the text-link action
 *
 * "Edit", "Remove", "Back to this month", "Try again": a quiet underlined word
 * that does something. It is the app's third tier of action, under the filled
 * `Button` and the ringed `IconButton`, and it was hand-copied into about
 * sixty places (nine files even kept their own constant for it). Use this
 * instead of restyling a `<button>` so the underline offset, the hover, the
 * disabled dimming and the touch target cannot drift apart again.
 *
 * WHAT IT CARRIES, so a call site does not have to:
 *  · `tap`: a 44px hit area around a 13px word, without drawing it any bigger.
 *  · a colour-only hover with the shared duration, and `disabled` dimming.
 *  · `type="button"`, so a link-style action inside a form never submits it.
 *  · no focus ring of its own: the global `:focus-visible` rule draws it.
 *
 * TONES, not colour overrides. `muted` (the default) is --dim-2 rising to ink
 * on hover. `danger` is the same word for something destructive: it stays calm
 * until you are about to press it, then turns --alert. `ink` and `alert` do
 * not change on hover: `ink` is the emphasised action inside a notice or a
 * banner, `alert` is a destructive action that is already the point of its
 * row. `onDark` is for text over the ink scrim of the lightbox.
 *
 * `tall` is for a link that sits alone on a line of a panel or a banner, where a
 * 13px word is too thin a target: it makes the control 44px high, centred.
 *
 * For an `<a>`, a `next/link` or a `<summary>`, which cannot be a `<button>`,
 * use `linkButtonClass()` so the look is still the same one.
 */

const TONES = {
  muted: "text-dim-2 hover:text-ink",
  danger: "text-dim-2 hover:text-alert",
  ink: "text-ink",
  alert: "text-alert",
  onDark: "text-bg",
} as const;

export type LinkButtonTone = keyof typeof TONES;

interface LinkButtonStyle {
  tone?: LinkButtonTone;
  tall?: boolean;
  className?: string;
}

export function linkButtonClass({ tone = "muted", tall, className }: LinkButtonStyle = {}): string {
  return cn(
    "tap rounded-xs bg-transparent p-0 font-sans text-caption underline underline-offset-[3px]",
    "transition-colors duration-hover ease-out disabled:opacity-[.55]",
    TONES[tone],
    tall && "inline-flex min-h-[44px] items-center",
    className
  );
}

export const LinkButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> &
    Omit<LinkButtonStyle, "className"> & { className?: string }
>(function LinkButton({ tone, tall, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={linkButtonClass({ tone, tall, className })}
      {...props}
    />
  );
});
