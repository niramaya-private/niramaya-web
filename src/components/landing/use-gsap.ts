"use client";

import * as React from "react";
import { gsap, ScrollTrigger, MOTION_QUERY } from "./gsap-setup";

export const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export interface Conditions {
  /** The visitor has not asked for reduced motion. */
  motion: boolean;
  /** A wide screen with motion allowed: the only place pins run. */
  wide: boolean;
}

/**
 * Builds scroll motion inside a gsap.matchMedia scoped to `ref`. Under prefers-reduced-motion neither condition
 * matches, `build` never runs and every element stays at its final, readable state (no pin, no fades). Everything
 * `build` creates is reverted on unmount. GSAP only sets a start state from inside this effect, so the page is
 * complete with JavaScript off. (@gsap/react is not installed, so this is the same pattern by hand.)
 */
export function useMotion(ref: React.RefObject<HTMLElement | null>, build: (c: Conditions) => void | (() => void)) {
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia(el);
    mm.add({ motion: MOTION_QUERY, wide: `(min-width: 1024px) and (min-height: 680px) and ${MOTION_QUERY}` }, (ctx) => build(ctx.conditions as unknown as Conditions));
    return () => mm.revert();
    // The build function closes over refs only; it runs once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Re-measure every pin and trigger once the display font has landed and whenever the language changes the copy. */
export function useRefreshOn(deps: unknown[]) {
  React.useEffect(() => {
    let live = true;
    const go = () => {
      if (live) ScrollTrigger.refresh();
    };
    if (document.fonts?.ready) document.fonts.ready.then(go);
    else go();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Copy blocks (`[data-rise]`) arrive once as they enter the viewport: a short fade with a small rise, with the
 * elements that enter together following each other in non-uniform steps. Only transform and opacity move.
 */
export function rise(scope: HTMLElement) {
  const els = scope.querySelectorAll<HTMLElement>("[data-rise]");
  if (!els.length) return;
  gsap.set(els, { opacity: 0, y: 16 });
  ScrollTrigger.batch(els, {
    start: "top 88%",
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, ease: "nmOut", stagger: { each: 0.08, ease: "power2.out" } }),
  });
}
