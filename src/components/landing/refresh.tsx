"use client";

import { useT } from "@/i18n";
import { useRefreshOn } from "./use-gsap";

/** Re-measures the scroll triggers after fonts load and when the language changes the copy. Renders nothing. */
export function Refresh() {
  const { lang } = useT();
  useRefreshOn([lang]);
  return null;
}
