"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { AlertIcon } from "@/components/art/icons";

/** What a sign-in failure says: the title is what happened, the fix is what to do. */
export interface LoginError {
  /** The stable error code, or a screen-local one such as SHORT_CODE. */
  code: string;
  title: string;
  fix: string;
  /** A terminal error is one where retrying is not the fix: the notice takes focus so it is read. */
  terminal: boolean;
}

/** The sign in error notice. Names the fix. Assertive, and a terminal one takes focus. */
export const LoginNotice = React.forwardRef<HTMLDivElement, { error: LoginError }>(function LoginNotice({ error }, ref) {
  const { t } = useT();
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-live="assertive" className="nl-notice">
      <AlertIcon size={20} />
      <div>
        <p className="nl-notice-label">{error.terminal ? t("login.blocked") : t("login.failed")}</p>
        <p className="nl-notice-title">{error.title}</p>
        <p className="nl-notice-fix">{error.fix}</p>
      </div>
    </div>
  );
});
