import * as React from "react";

import { cn } from "@/lib/utils";

/** Figures: ink colours totals, always. A category is colour, a total is ink. */

/**
 * A font size that lets `text` fit the width of its container, capped at
 * `maxPx` and floored at `minPx`.
 *
 * WHY NOT BREAKPOINTS. A viewport breakpoint says nothing about the box a
 * figure actually sits in: at 1024px the dashboard's 7fr column is about
 * 350px wide, and a 108px figure ran out of its panel. `cqi` is 1% of the nearest
 * `container-type: inline-size` ancestor (the wrapper `FitFigure` renders),
 * and a figure is set in a monospaced face, so its width is simply
 * characters × advance. 0.62em is Geist Mono's advance plus the tracking and
 * measured, with a little room to spare.
 */
export function fitFigureFontSize(text: string, maxPx: number, minPx = 28): string {
  const chars = Math.max(1, Array.from(text).length);
  const perChar = 100 / (chars * 0.62);
  return `clamp(${minPx}px, ${perChar.toFixed(2)}cqi, ${maxPx}px)`;
}

/**
 * The wrapper every big figure sits in: a block-level size container, so the
 * figure inside can be sized against the panel's width (see
 * `fitFigureFontSize`). `sizeText` is what the width is computed from, for a
 * figure whose rendered text changes as it animates (the count-up).
 */
export function FitFigure({
  sizeText,
  maxPx,
  minPx,
  className,
  wrapperClassName,
  children,
  ...props
}: {
  sizeText: string;
  maxPx: number;
  minPx?: number;
  wrapperClassName?: string;
} & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <div className={cn("w-full min-w-0 [container-type:inline-size]", wrapperClassName)}>
      <p
        className={cn("money m-0 whitespace-nowrap leading-[1.05]", className)}
        style={{ fontSize: fitFigureFontSize(sizeText, maxPx, minPx) }}
        {...props}
      >
        {children}
      </p>
    </div>
  );
}

/** A labelled sub-figure. Used under the primary figure and in stat strips. */
export function Stat({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <span className="block font-num text-micro uppercase tracking-micro text-dim">{label}</span>
      <span className="money mt-2 block text-body">{value}</span>
    </div>
  );
}

/** A row of stats separated from what is above it by a hairline. */
export function StatRow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mt-18 grid gap-22 border-t border-rule pt-14", "grid-cols-2", className)}>
      {children}
    </div>
  );
}


/**
 * Estimated width of `text` in em, for the figure's face (Geist at weight 500, lining tabular
 * digits): digits 0.6, comma 0.3, minus 0.5, anything else 0.6. Never below 1.
 */
export function figureEm(text: string): number {
  let em = 0;
  for (const ch of Array.from(text)) {
    if (ch === ",") em += 0.3;
    else if (ch === "-" || ch === "\u2212") em += 0.5;
    else em += 0.6;
  }
  return Math.max(1, em);
}

/**
 * A big figure: Geist, upright, lining and tabular, sized to its container with a container query
 * between `minPx` and `maxPx` so it never wraps or overflows. `unknown` shows a dash, never a zero.
 * It never counts up.
 */
export function DisplayFigure({
  value,
  unknown = false,
  maxPx = 72,
  minPx = 32,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  unknown?: boolean;
  maxPx?: number;
  minPx?: number;
  className?: string;
  "aria-label"?: string;
}) {
  const text = unknown ? "\u2013" : value;
  const em = figureEm(text);
  return (
    <div className={cn("block min-w-0 [container-type:inline-size]", className)}>
      <p
        aria-label={ariaLabel}
        className="m-0 whitespace-nowrap font-sans font-medium leading-[1.05] tracking-[-0.035em] text-ink"
        style={{ fontSize: `clamp(${minPx}px, ${(96 / em).toFixed(2)}cqi, ${maxPx}px)` }}
      >
        {text}
      </p>
    </div>
  );
}
