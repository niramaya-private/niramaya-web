"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { cn, FOCUS_RING } from "@/lib/utils";

/** What a sign-in failure says: the title is what happened, the fix is what to do. */
export interface LoginError {
  /** The stable error code, or a screen-local one such as SHORT_CODE. */
  code: string;
  title: string;
  fix: string;
  /** A terminal error is one where retrying is not the fix: the notice takes focus so it is read. */
  terminal: boolean;
}

/**
 * The sign-in error notice. An error is an ink-bordered panel, not coloured text, and every notice NAMES THE FIX.
 * It is not `Notice` from the app primitives on purpose: it takes a typed `LoginError`, is drawn with an ink-wash
 * fill and a mono "Blocked" / "Didn't work" label, and is assertive rather than merely `alert`.
 */
export const LoginNotice = React.forwardRef<HTMLDivElement, { error: LoginError }>(
  function LoginNotice({ error }, ref) {
    const { t } = useT();
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="alert"
        aria-live="assertive"
        className={cn("border-panel border-ink rounded-notice px-22 py-18 bg-ink-wash", FOCUS_RING)}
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
  }
);
