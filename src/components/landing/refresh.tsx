"use client";

import { useT } from "@/i18n";
import { useIsoLayoutEffect, useRefreshOn } from "./use-gsap";

/**
 * Start at the top and re-measure the scroll triggers after fonts load and when the language changes the copy.
 * Browsers restore the old scroll offset on reload, which would drop a visitor inside a pinned section before it was
 * measured, so restoration is turned off for this page (a real #anchor is left alone). Renders nothing.
 */
export function Refresh() {
  const { lang } = useT();
  useIsoLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo(0, 0);
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);
  useRefreshOn([lang]);
  return null;
}
