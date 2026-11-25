import * as React from "react";

import { cn } from "@/lib/utils";
import { formatInr } from "@/lib/format";

/** Figures: ink colours totals, always. A category is colour, a total is ink. */

/**
 * A font size that lets `text` fit the width of its container, capped at
 * `maxPx` and floored at `minPx`.
 *
 * WHY NOT BREAKPOINTS. A viewport breakpoint says nothing about the box a
 * figure actually sits in: at 1024px the dashboard's 7fr column is about
 * 350px wide, and a 108px "₹93,459" ran out of its panel, while an eight-digit
 * "₹1,23,45,678" overflowed at every width. `cqi` is 1% of the nearest
 * `container-type: inline-size` ancestor (the wrapper `FitFigure` renders),
 * and a rupee figure is set in a monospaced face, so its width is simply
 * characters × advance. 0.62em is Geist Mono's advance plus the tracking and
 * the slightly wider ₹ glyph, measured, with a little room to spare.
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

/** A right-aligned mono figure with its label above: the panel summary strip. */
export function Readout({
  label,
  value,
  sub,
  className,
}: {
  label: React.ReactNode;
  value: number | string;
  sub?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <span className="block font-num text-micro uppercase tracking-micro text-dim">{label}</span>
      <span className="money mt-4 block text-h3">
        {typeof value === "number" ? formatInr(value) : value}
      </span>
      {sub ? (
        <span className="mt-2 block font-num text-micro uppercase tracking-micro text-dim-2">
          {sub}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Estimated width of `text` in em, for the poster figure's face (Bricolage 800, tight
 * tracking, lining numerals): digits 0.6, comma 0.3, rupee sign 0.66, minus 0.5, anything
 * else 0.6. Never below 1 so an empty or one-character value still gets a sane size.
 */
export function figureEm(text: string): number {
  let em = 0;
  for (const ch of Array.from(text)) {
    if (ch === ",") em += 0.3;
    else if (ch === "₹") em += 0.66;
    else if (ch === "-" || ch === "−") em += 0.5;
    else em += 0.6;
  }
  return Math.max(1, em);
}

const SWASH_CLASS = {
  guiltfree: "bg-bucket-guiltfree",
  invest: "bg-bucket-invest",
  savings: "bg-bucket-savings",
  fixed: "bg-bucket-fixed",
  // Ink on ink would hide the figure, so the "ink" stroke is a pale ink tint.
  ink: "bg-[color-mix(in_srgb,var(--ink)_14%,transparent)]",
} as const;

export type DisplayFigureSwash = keyof typeof SWASH_CLASS;

/**
 * The poster figure: ONE per page, in a Poster top. `value` is already formatted
 * ("₹95,098"). It is sized to its container with a container query (`cqi`) from an
 * estimate of its width, between `minPx` and `maxPx`, and never wraps. `swash` draws a
 * highlighter stroke behind the lower part of the figure. `unknown` shows a dash,
 * never a zero. It never counts up.
 */
export function DisplayFigure({
  value,
  swash,
  unknown = false,
  maxPx = 168,
  minPx = 48,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  swash?: DisplayFigureSwash;
  unknown?: boolean;
  maxPx?: number;
  minPx?: number;
  className?: string;
  "aria-label"?: string;
}) {
  const text = unknown ? "–" : value;
  const em = figureEm(text);
  return (
    <div className={cn("block min-w-0 [container-type:inline-size]", className)}>
      <p
        aria-label={ariaLabel}
        className="rise-in m-0 whitespace-nowrap font-disp font-extrabold leading-[1.02] tracking-[-0.04em] text-ink"
        style={{ fontSize: `clamp(${minPx}px, ${(96 / em).toFixed(2)}cqi, ${maxPx}px)` }}
      >
        <span className="relative isolate inline-block">
          {swash ? (
            <span
              aria-hidden="true"
              className={cn(
                "absolute -bottom-[0.02em] -left-[0.04em] -right-[0.04em] -z-10 h-[30%] rounded-pill",
                SWASH_CLASS[swash]
              )}
            />
          ) : null}
          {text}
        </span>
      </p>
    </div>
  );
}
