"use client";

import { Fragment } from "react";

import { describeShortcut, shortcutKeycaps, type Platform } from "@/lib/shortcuts";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** One keycap: a hairline box in the numeral face, the size of a line of caption text. */
export const KBD_CLASS =
  "inline-grid h-[20px] min-w-[20px] place-items-center rounded-xs border-hair border-ink bg-bg px-4 font-num text-[11px] font-medium leading-none text-ink";

/**
 * A shortcut drawn as keycaps: `⌘ K` on a Mac, `Ctrl K` elsewhere, `G then D`
 * for a sequence, alternatives joined by "or".
 *
 * The caps are hidden from assistive tech and the shortcut is read out once in
 * words instead ("G then D"), because a screen reader announcing "command
 * symbol, K" or two separate letters says less than the sentence does.
 * `decorative` drops even that, for places whose accessible name must stay
 * just the label (a palette option).
 */
export function Keycaps({
  keys,
  platform,
  className,
  decorative = false,
}: {
  keys: string | string[];
  platform: Platform;
  className?: string;
  decorative?: boolean;
}) {
  const { t } = useT();
  const alternatives = Array.isArray(keys) ? keys : [keys];
  return (
    <span className={cn("inline-flex items-center", className)}>
      {decorative ? null : (
        <span className="sr-only">
          {alternatives.map((k) => describeShortcut(k, platform)).join(` ${t("shortcuts.or")} `)}
        </span>
      )}
      <span aria-hidden className="inline-flex flex-wrap items-center gap-4">
        {alternatives.map((k, ai) => (
          <Fragment key={k}>
            {ai > 0 ? <span className="font-sans text-caption text-dim-2">{t("shortcuts.or")}</span> : null}
            {shortcutKeycaps(k, platform).map((chord, ci) => (
              <Fragment key={ci}>
                {ci > 0 ? <span className="font-sans text-caption text-dim-2">{t("shortcuts.then")}</span> : null}
                <span className="inline-flex items-center gap-2">
                  {chord.map((cap, i) => (
                    <kbd key={i} className={KBD_CLASS}>
                      {cap}
                    </kbd>
                  ))}
                </span>
              </Fragment>
            ))}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
