"use client";

import { useInView, type InViewOptions } from "./useInView";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * A one-shot reveal when an element scrolls into view.
 *
 *   const reveal = useReveal<HTMLDivElement>();
 *   <div ref={reveal.ref} className="reveal-up" data-revealed={reveal.revealed} />
 *
 * `.reveal-up` (globals.css) rests visible, and only hides the element while
 * `data-revealed="false"`. `revealed` is true from the first render under
 * reduced motion and until the observer has run, so the final state is
 * always what a person sees at rest and without script.
 */
export function useReveal<T extends Element = HTMLElement>(options?: InViewOptions) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInView<T>(options);
  return { ref, revealed: reduced || inView };
}
