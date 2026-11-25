"use client";

/**
 * What a shortcut or palette action does to the page once it is on screen:
 * bring something into view, put focus in it, press a toast's Undo.
 *
 * These reach into the DOM by id rather than through props because the thing
 * they act on lives in a page the shell knows nothing about (the add form on
 * Transactions, the Connected apps panel in Settings), and threading a ref
 * from every page up to the shell would couple all of them to it.
 */

function prefersReducedMotion(): boolean {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/**
 * Scrolls `el` into view and moves focus to `focusTarget` (or `el` itself).
 *
 * A panel is not focusable on its own, so it is given `tabindex="-1"` first:
 * without focus, a keyboard or screen reader user would still be sitting on
 * whatever they had before, with the page scrolled somewhere else entirely.
 * `preventScroll` stops the focus call fighting the smooth scroll.
 */
export function revealElement(
  el: HTMLElement,
  focusTarget: HTMLElement | null = el,
  block: ScrollLogicalPosition = "start"
): void {
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block });
  const target = focusTarget ?? el;
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex"))
    target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

interface PendingReveal {
  path: string;
  find: () => HTMLElement | null;
  reveal: (el: HTMLElement) => void;
  expires: number;
}

// Module state, deliberately: a client-side navigation keeps this module
// loaded while the page (and the shell inside it) remounts, which is exactly
// the gap this has to bridge. A full reload drops it, which is right too.
let pending: PendingReveal | null = null;

const REVEAL_WAIT_MS = 8000;

/**
 * Go to `path` (unless already there) and reveal an element once it exists.
 *
 * The element usually does not exist yet when this runs: the page has to
 * mount, sign-in has to resolve and the page's data has to load before a panel
 * renders. So the reveal is parked here and `flushPendingReveal`, called by
 * the shell on every route, polls for it for a few seconds.
 */
export function goAndReveal({
  navigate,
  currentPath,
  path,
  href = path,
  find,
  reveal,
}: {
  navigate: (href: string) => void;
  currentPath: string;
  path: string;
  href?: string;
  find: () => HTMLElement | null;
  reveal: (el: HTMLElement) => void;
}): void {
  pending = { path, find, reveal, expires: Date.now() + REVEAL_WAIT_MS };
  if (currentPath === path) flushPendingReveal(currentPath);
  else navigate(href);
}

/** Runs a parked reveal for this route. Returns a cleanup that stops polling (not the reveal itself). */
export function flushPendingReveal(pathname: string): () => void {
  const job = pending;
  if (!job || job.path !== pathname) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = () => {
    if (pending !== job) return;
    const el = job.find();
    if (el) {
      pending = null;
      job.reveal(el);
      return;
    }
    if (Date.now() > job.expires) {
      pending = null;
      return;
    }
    timer = setTimeout(tick, 120);
  };
  tick();
  return () => clearTimeout(timer);
}

const FIELD_SELECTOR =
  "input:not([type=hidden]):not([disabled]):not(.sr-only), select:not([disabled]), textarea:not([disabled])";

/** The first field a person can type into inside `root`. */
export function firstField(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(FIELD_SELECTOR);
}

/**
 * Presses Undo on the newest toast offering one. Returns false when no toast
 * is offering it, so the key falls through and nothing pretends to have
 * happened. The button click is the real path: it runs the same handler and
 * dismisses the toast, so the offer cannot be taken twice.
 */
export function pressLatestUndo(): boolean {
  const offers = document.querySelectorAll<HTMLButtonElement>('[data-toast-undo]');
  const latest = offers[offers.length - 1];
  if (!latest) return false;
  latest.click();
  return true;
}

/**
 * Focuses the page's main search box: one marked `data-primary-search`, else
 * the first visible search field in `<main>`. False when the page has none.
 */
export function focusPageSearch(): boolean {
  const root = document.querySelector("main") ?? document.body;
  const marked = root.querySelector<HTMLInputElement>("[data-primary-search]");
  const field =
    marked ??
    Array.from(root.querySelectorAll<HTMLInputElement>('input[type="search"]')).find(
      (el) => !el.disabled && el.getClientRects().length > 0
    );
  if (!field) return false;
  field.focus();
  field.select?.();
  return true;
}
