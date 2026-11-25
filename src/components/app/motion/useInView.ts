"use client";

import { useEffect, useRef, useState } from "react";

export interface InViewOptions {
  /** Fraction of the element that must show. Default 0.15. */
  threshold?: number;
  /** Grow or shrink the viewport, e.g. "0px 0px -10% 0px". */
  rootMargin?: string;
  /** Stop watching after the first time it shows. Default true. */
  once?: boolean;
}

/**
 * Whether an element is on screen. `ref` goes on the element; `inView` flips
 * to true when it shows. Without IntersectionObserver (old browsers, some test
 * runners) it reports true straight away, so content is never left hidden.
 */
export function useInView<T extends Element = HTMLElement>({
  threshold = 0.15,
  rootMargin = "0px",
  once = true,
}: InViewOptions = {}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setInView(false);
          }
        }
      },
      { threshold, rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return { ref, inView };
}
