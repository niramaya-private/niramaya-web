"use client";

import * as React from "react";

import { useT } from "@/i18n";

/**
 * Error notice
 *
 * Replaces the previous raw red `<p>`. Two rules:
 *
 *  · An error is an ink-bordered panel, not coloured text. Colour alone never
 *    carries meaning, and a wall of red on a cream page reads as a crash.
 *    `--alert` is used for the rule and the label only.
 *
 *  · Every notice NAMES THE FIX. The title says what happened; the second line
 *    says what to do. If a message cannot offer a fix it is not ready to ship.
 *
 * `role="alert"` so screen readers announce it the moment it appears, and
 * `aria-live="assertive"` because the user is blocked until they act on it.
 */
export interface LoginError {
  /** The stable error code, or a screen-local one such as SHORT_CODE. */
  code: string;
  title: string;
  fix: string;
  /** A terminal error is one where retrying is not the fix: the notice takes focus so it is read. */
  terminal: boolean;
}

export const Notice = React.forwardRef<HTMLDivElement, { error: LoginError }>(
  function Notice({ error }, ref) {
  const { t } = useT();
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-live="assertive"
      className="border-panel border-ink rounded-notice px-22 py-18 bg-ink-wash focus-visible:outline-focus focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px]"
    >
      <div className="flex items-center gap-8 mb-6">
        <span aria-hidden className="inline-block w-12 h-12 rounded-pill bg-alert" />
        <span className="font-num text-label uppercase text-alert">
          {error.terminal ? t("login.blocked") : t("login.failed")}
        </span>
      </div>
      <p className="font-sans text-body-s font-semibold text-ink m-0">{error.title}</p>
      {/* Sentence-length, so --dim-2 (5.71:1), never --dim (4.37:1). */}
      <p className="font-sans text-caption text-dim-2 mt-4 mb-0">{error.fix}</p>
    </div>
  );
});
