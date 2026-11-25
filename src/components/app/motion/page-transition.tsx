"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

/**
 * Sorted · moving between screens
 *
 * Screens change instantly. There is no page transition: no circle reveal, no fade between routes
 * (an earlier View Transition was removed because it was slow to read and ran on every click).
 * `useAppNavigate` stays as the one way to navigate from code, so a caller never reaches for the
 * router directly, and `isModifiedClick` still lets a click with a modifier key (new tab, new
 * window) fall through to the browser. Focus, scroll reset and the sheet closing are the router's
 * and the shell's own.
 */

interface NavigateOptions {
  /** Kept for callers that passed where a transition should start from. Unused. */
  origin?: unknown;
  replace?: boolean;
}

/** Whether a click should be left to the browser (new tab and friends). */
export function isModifiedClick(e: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  button: number;
}): boolean {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
}

export function useAppNavigate() {
  const router = useRouter();
  return useCallback(
    (href: string, options: NavigateOptions = {}) => {
      if (options.replace) router.replace(href);
      else router.push(href);
    },
    [router]
  );
}
