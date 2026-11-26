"use client";

import * as React from "react";
import Link from "next/link";

import { createAvatar } from "@dicebear/core";
import * as lorelei from "@dicebear/lorelei";

import { cn, FOCUS_RING } from "@/lib/utils";

/** Rows and lists: the chip, content, amount layout and what wraps around it. */

/**
 * The row: chip · content · amount. The single most repeated layout in the
 * product, and the reason the chip column is a fixed 30px: an untethered row
 * leaves its gutter EMPTY rather than shifting left, so the chip column never
 * wavers as you scan down.
 */
export function Row({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "grid grid-cols-row items-center gap-x-14 gap-y-8 border-b border-rule py-12",
        "last:border-b-0",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A row's primary name, with an optional mono sub-line under it.
 *
 * The sub-line is --dim-2, not --dim. It carries real information a person
 * reads (a date, the account, what a rule files into), and --dim at 4.37:1
 * fails AA for exactly that kind of text: see the contrast table in
 * tokens.css. --dim stays reserved for labels, which are furniture.
 *
 * HOW A LONG NAME BEHAVES. From `sm` up the row is one line and both lines
 * truncate with an ellipsis. On a phone the amount and the row's actions take
 * most of the width, and a single truncated line left the name a letter or two
 * wide ("H", "IC..."), so there it wraps onto two lines before truncating. A
 * string name and sub-line carry the full text as `title`, so nothing that is
 * cut is unreachable.
 *
 * `href` makes the name a link. The link is the outer element and the clamp
 * sits inside it, because `overflow: hidden` on an element also clips the 44px
 * invisible hit area (`tap`) of anything positioned inside it.
 */
export function RowName({
  name,
  sub,
  href,
  hrefTitle,
  className,
}: {
  name: React.ReactNode;
  sub?: React.ReactNode;
  href?: string;
  hrefTitle?: string;
  className?: string;
}) {
  const nameText = (
    <span
      className="block break-words max-sm:line-clamp-2 sm:truncate"
      title={typeof name === "string" && !href ? name : undefined}
    >
      {name}
    </span>
  );
  return (
    <span className={cn("min-w-0 pr-14 text-body-s", className)}>
      {href ? (
        <Link
          href={href}
          title={hrefTitle}
          className="tap block rounded-xs text-ink no-underline decoration-dim underline-offset-[3px] hover:underline"
        >
          {nameText}
        </Link>
      ) : (
        nameText
      )}
      {sub ? (
        <span
          className="mt-2 block break-words font-sans text-caption text-dim-2 max-sm:line-clamp-2 sm:truncate"
          title={typeof sub === "string" ? sub : undefined}
        >
          {sub}
        </span>
      ) : null}
    </span>
  );
}

/** A row's amount. Mono, tabular, never wrapping. */
export function Amount({ className, children, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn("money whitespace-nowrap text-body-s", className)} {...props}>
      {children}
    </span>
  );
}

/**
 * How many rows of a list get the entrance stagger: the count present the
 * first time the list had any rows at all.
 *
 * The stagger belongs to the skeleton-to-data swap only. Rows appended later
 * by "Load more" or "Show more" mount with the class too, and without this
 * cutoff every one of them faded in from zero on its own delay, which after a
 * few pages meant rows that stayed invisible for seconds. Rows at or past the
 * cutoff render plainly. `resetKey` restarts the count for a genuinely new
 * list (a different filter), which does deserve its own entrance.
 */
export function useStaggerCutoff(count: number, resetKey?: string): number {
  const ref = React.useRef<{ key: string | undefined; cutoff: number | null }>({
    key: resetKey,
    cutoff: null,
  });
  if (ref.current.key !== resetKey) ref.current = { key: resetKey, cutoff: null };
  if (ref.current.cutoff === null && count > 0) ref.current.cutoff = count;
  return ref.current.cutoff ?? 0;
}

/**
 * A table that can still be reached when it does not fit.
 *
 * `overflow-x: auto` alone is a mouse-and-trackpad affordance: a keyboard user
 * cannot scroll a container that is not focusable, so any column past the fold
 * is simply unreachable for them. Giving the wrapper `tabIndex={0}` and a
 * `role="region"` with a name makes it a real, focusable, announced scroller:
 * the same fix the landing page's horizontal rail carries.
 *
 * It is `relative` on purpose: a visually hidden header (`sr-only` is `position: absolute`)
 * in the last column is otherwise positioned against the PAGE, so it escapes this clip and
 * stretches the whole document sideways (the tax carry-forward table made the page 600px wide).
 *
 * The columns that matter most are still visible without scrolling at every
 * width; see the `hidden sm:table-cell` treatment at each call site.
 */
export function ScrollableTable({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("relative -mx-4 overflow-x-auto px-4", FOCUS_RING, className)}
    >
      {children}
    </div>
  );
}

// Faces come from DiceBear's Lorelei set (artwork CC0 1.0, by Lisa Wischofsky), drawn locally from the seed: no network.
const BACKDROPS = ["d4e9df", "c4f0dc", "f6e3bc", "f7d5cf", "e6f2ec"]; // mint, bright mint, saffron tint, rose tint, paper green
const SKIN = ["f2c9a5", "e0a97e", "c98a5e", "a86b45", "7b4b2f"];
const HAIR = ["1f1a17", "3a2a20", "5b3a25", "8a5a2b"];
const GREY_HAIR = "cfd5d3";
const HAPPY_MOUTHS = Array.from({ length: 18 }, (_, i) => `happy${String(i + 1).padStart(2, "0")}`);
const faces = new Map<string, string | null>();

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** The same seed always gives the same face. Null when the picture cannot be made, so the caller shows initials. */
function faceFor(seed: string, older: boolean): string | null {
  const key = `${seed}|${older}`;
  const hit = faces.get(key);
  if (hit !== undefined) return hit;
  let uri: string | null = null;
  try {
    const h = hash(seed);
    uri = createAvatar(lorelei, {
      seed, backgroundColor: [BACKDROPS[h % BACKDROPS.length]], skinColor: [SKIN[(h >>> 4) % SKIN.length]],
      hairColor: [older ? GREY_HAIR : HAIR[(h >>> 8) % HAIR.length]], mouth: HAPPY_MOUTHS as never,
    }).toDataUri();
  } catch { uri = null; }
  faces.set(key, uri);
  return uri;
}

/**
 * One avatar for a person everywhere: a friendly illustrated face drawn from `seed` (the patient id, so it is the same
 * on every screen), or the first letter on a soft tint when no picture can be made.
 */
export function Avatar({ name, seed, age, size = 30, className }: { name: string; seed?: string; age?: number | null; size?: number; className?: string }) {
  const uri = faceFor(seed ?? name, age != null && age >= 60);
  if (uri) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={uri} alt="" aria-hidden width={size} height={size} style={{ width: size, height: size }} className={cn("flex-none rounded-pill", className)} />;
  }
  return (
    <span aria-hidden style={{ width: size, height: size }} className={cn("grid flex-none place-items-center rounded-pill bg-hero-field font-sans text-caption font-semibold uppercase text-pine", className)}>
      {name.trim()[0] ?? "?"}
    </span>
  );
}
