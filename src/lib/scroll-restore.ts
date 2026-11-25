"use client";

import { useEffect, useRef } from "react";

/**
 * Sorted · scroll restoration for the app shell
 *
 * WHY THIS EXISTS. Every screen mounts its own `ProtectedLayout`, and from `lg` up its `<main>` is
 * the one element that scrolls. The browser (and Next) only restore the DOCUMENT's scroll, so
 * leaving the ledger for a transaction's page, a person or another screen and pressing Back
 * dropped the person at the top of a brand new `<main>`, with the loaded pages and the place they
 * had reached forgotten. The filters were already in the URL (`useTableUrlState`), and the loaded
 * rows stay in the query cache, so the missing piece was the position.
 *
 * HOW. The shell remembers the scroll position per address (path and query) in `sessionStorage`
 * while the person scrolls. When a screen opens because of Back, Forward or a reload (a history
 * traversal, never a fresh link), it puts the position back, and keeps putting it back while the
 * content above the target is still arriving (a list that loads another page, a panel that lands
 * late) until the person scrolls, touches or types themselves, or a few seconds pass.
 *
 * A client-side link to a screen starts at the top as before.
 */

const PREFIX = "scroll:";
/** How long a traversal stays "waiting for a screen to restore it". */
const PENDING_MS = 5000;
/** How long the shell keeps re-aligning while content loads. */
const HOLD_MS = 6000;

let pendingSince = 0;
/** True from the moment a screen starts restoring a position until it lets go. */
let restoring = false;

function navigationType(): string | undefined {
  if (typeof performance === "undefined" || !performance.getEntriesByType) return undefined;
  const entry = performance.getEntriesByType("navigation")[0] as
    PerformanceNavigationTiming | undefined;
  return entry?.type;
}

if (typeof window !== "undefined") {
  // Back and Forward inside the app (and out of it, onto an entry of this document).
  window.addEventListener("popstate", () => {
    pendingSince = Date.now();
  });
  // A reload, or the browser's Back onto this document from another site.
  const type = navigationType();
  if (type === "reload" || type === "back_forward") pendingSince = Date.now();
}

/** The address a position is stored under: path and query, never the hash. */
function currentKey(): string {
  return PREFIX + window.location.pathname + window.location.search;
}

function readSaved(key: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeSaved(key: string, top: number): void {
  try {
    if (top > 0) window.sessionStorage.setItem(key, String(Math.round(top)));
    else window.sessionStorage.removeItem(key);
  } catch {
    // Private mode or blocked storage: the position is simply not kept.
  }
}

/** True while this address was reached by Back, Forward or a reload and has a place to return to. */
export function hasPendingScrollRestore(): boolean {
  if (typeof window === "undefined") return false;
  if (restoring) return true;
  if (Date.now() - pendingSince > PENDING_MS) return false;
  return readSaved(currentKey()) !== null;
}

/** The element that scrolls right now: `<main>` from `lg` up, the document below. */
function scroller(): { el: HTMLElement; top: () => number; set: (y: number) => void } {
  const main = document.querySelector("main");
  // Decided by the breakpoint, not by whether `<main>` overflows yet: while a list is still loading
  // `<main>` is short, and picking the document then would restore nothing.
  if (main instanceof HTMLElement && window.matchMedia("(min-width: 1024px)").matches) {
    return { el: main, top: () => main.scrollTop, set: (y) => (main.scrollTop = y) };
  }
  const doc = (document.scrollingElement ?? document.documentElement) as HTMLElement;
  return { el: doc, top: () => doc.scrollTop, set: (y) => window.scrollTo(0, y) };
}

/**
 * Called once by the app shell, with `ready` true when the page content (not the loading
 * skeleton) is on screen. Saves the position while scrolling; restores it on a traversal.
 */
export function useScrollRestore(ready: boolean): void {
  // Decided once per mount: a traversal arrival with a saved position.
  const target = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    const main = document.querySelector("main");

    // ── remember ──────────────────────────────────────────────────────────
    let frame = 0;
    const save = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => writeSaved(currentKey(), scroller().top()));
    };
    main?.addEventListener("scroll", save, { passive: true });
    window.addEventListener("scroll", save, { passive: true });

    // ── restore ───────────────────────────────────────────────────────────
    if (target.current === undefined) {
      target.current = hasPendingScrollRestore() ? readSaved(currentKey()) : null;
      pendingSince = 0;
    }
    const wanted = target.current;
    let release = () => {};
    if (wanted) {
      const align = () => {
        const s = scroller();
        if (Math.abs(s.top() - wanted) > 1) s.set(wanted);
      };
      restoring = true;
      align();
      const observer =
        typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => align());
      const root = main ?? document.body;
      if (observer) for (const child of Array.from(root.children)) observer.observe(child);
      const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
      const stop = () => {
        restoring = false;
        observer?.disconnect();
        for (const name of events) window.removeEventListener(name, stop, true);
        clearTimeout(timer);
      };
      for (const name of events)
        window.addEventListener(name, stop, { capture: true, passive: true });
      const timer = setTimeout(stop, HOLD_MS);
      release = stop;
    }

    return () => {
      cancelAnimationFrame(frame);
      main?.removeEventListener("scroll", save);
      window.removeEventListener("scroll", save);
      release();
    };
  }, [ready]);
}
