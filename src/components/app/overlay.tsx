"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/**
 * Sorted · the overlay foundation
 *
 * Every layer that covers the page and asks for the person's attention (the
 * `Modal`, the mobile navigation drawer, the command palette, the image
 * lightbox) is built on this file, so they all behave the same way from the
 * keyboard and none of them can quietly miss a piece:
 *
 * - `useOverlay`: Escape closes it (only the TOPMOST one when several are
 *   open), Tab and Shift+Tab stay inside it, focus goes in on open and back to
 *   whatever opened it on close, and the page behind stops scrolling (counted,
 *   so stacked overlays hand scrolling back only when the last one closes).
 * - `OverlayPortal`: renders at `document.body`, out of the page's stacking.
 * - `OVERLAY_Z`: the one list of stacking layers.
 * - `dialogProps`: the `role` / `aria-modal` / label wiring.
 *
 * A new overlay uses these; it does not add its own keydown listener.
 */

// Stacking · one list of layers

/**
 * Where each overlay sits, lowest first. Whole class strings, not built from
 * a number, because Tailwind finds classes by scanning source text. Two layers
 * may share a number (the drawer and the modal's scrim): the later one in the
 * document wins the tie, and every portalled overlay is later than the shell.
 * The skip link and the "then..." hint in the shell sit above all of these on
 * purpose, at `z-[60]`.
 */
export const OVERLAY_Z = {
  drawerScrim: "z-40",
  drawer: "z-50",
  modalScrim: "z-50",
  modalPanel: "z-[51]",
  paletteScrim: "z-[52]",
  palettePanel: "z-[53]",
  lightbox: "z-[60]",
} as const;

/**
 * Portalled to `document.body` rather than rendered where the trigger lives in
 * the tree: `position: fixed` only escapes the DOM for LAYOUT, not for
 * paint/stacking order, which is still resolved by tree position. A
 * `position: sticky` ancestor elsewhere on the page (e.g. `PinnedColumn`) has
 * z-index:auto too, so without a portal it can end up painted (and
 * hit-tested) ABOVE a backdrop the moment it is later in the DOM than wherever
 * the overlay happens to be nested, which silently broke both the dimming and
 * the click-blocking on any page with a sticky side column. Rendering at
 * `document.body`'s root sidesteps the whole ancestor chain, so no future
 * positioning change anywhere on the page can repeat this.
 *
 * Only render this once the overlay is open: that only ever happens on the
 * client, after mount, so `document` exists.
 */
export function OverlayPortal({ children }: { children: React.ReactNode }) {
  return createPortal(children, document.body);
}

// Dialog wiring

/**
 * The attributes that make a layer a dialog to assistive tech. `modal: false`
 * leaves `aria-modal` off, for a drawer that is only a dialog while it is open.
 */
export function dialogProps({
  label,
  labelledBy,
  modal = true,
}: {
  label?: string;
  labelledBy?: string;
  modal?: boolean;
}) {
  return {
    role: "dialog" as const,
    "aria-modal": modal || undefined,
    "aria-label": label,
    "aria-labelledby": labelledBy,
  };
}

// Scroll lock · the page behind an overlay holds still

/**
 * How many overlays currently want the page behind them frozen, and the inline
 * styles to put back when the last of them closes. Module scope, not per
 * component: a lightbox opened from inside an edit dialog is two locks on the
 * same page, and the inner one closing must not hand scrolling back while the
 * outer one is still open.
 */
let scrollLocks = 0;
let lockedStyles: { el: HTMLElement; overflow: string; paddingRight: string; top: number }[] = [];
/** The document's own scroll position while locked, put back on release. */
let lockedWindowY = 0;

/**
 * WHICH ELEMENT ACTUALLY SCROLLS. At `lg` and up the shell is `h-screen` and
 * `<main>` is the scroller, so freezing `document.body` alone does nothing;
 * below `lg` the document scrolls and `<main>` is a plain block. Both are
 * locked, which covers either arrangement without the overlay having to know
 * which one is in force.
 */
function scrollLockTargets(): HTMLElement[] {
  const main = document.querySelector("main");
  return main instanceof HTMLElement ? [document.body, main] : [document.body];
}

/**
 * Holds the page behind an open overlay still, and gives back the width its
 * scrollbar occupied as padding so nothing shifts sideways on open. (On a
 * platform with overlay scrollbars the gutter is zero and this is a no-op.)
 * `useOverlay` calls this; use it directly only for something that is not an
 * overlay but still must freeze the page.
 */
export function useScrollLock(active: boolean): void {
  React.useEffect(() => {
    if (!active) return;
    scrollLocks += 1;
    if (scrollLocks === 1) {
      const targets = scrollLockTargets();
      lockedStyles = targets.map((el) => ({
        el,
        overflow: el.style.overflow,
        paddingRight: el.style.paddingRight,
        top: el.scrollTop,
      }));
      lockedWindowY = window.scrollY;
      for (const el of targets) {
        const gutter =
          el === document.body
            ? window.innerWidth - document.documentElement.clientWidth
            : el.offsetWidth - el.clientWidth;
        if (gutter > 0) {
          const current = Number.parseFloat(window.getComputedStyle(el).paddingRight) || 0;
          el.style.paddingRight = `${current + gutter}px`;
        }
        el.style.overflow = "hidden";
      }
    }
    return () => {
      scrollLocks -= 1;
      if (scrollLocks > 0) return;
      for (const saved of lockedStyles) {
        saved.el.style.overflow = saved.overflow;
        saved.el.style.paddingRight = saved.paddingRight;
        // Whatever moved the page while it was frozen (a focus, a layout change, a browser quirk),
        // closing a dialog gives the person back exactly the place they were at.
        if (saved.el !== document.body && saved.el.scrollTop !== saved.top) {
          saved.el.scrollTop = saved.top;
        }
      }
      if (window.scrollY !== lockedWindowY) window.scrollTo(0, lockedWindowY);
      lockedStyles = [];
    };
  }, [active]);
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Tabbable descendants, in DOM order, skipping anything not rendered. */
export function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0 || el === document.activeElement
  );
}

/**
 * Keeps Tab inside `panel`: `aria-modal` tells assistive tech the page behind
 * is inert, and Tab has to agree with it, otherwise keyboard focus walks out
 * into controls hidden under the backdrop.
 */
function trapTab(e: KeyboardEvent, panel: HTMLElement): void {
  const items = focusableWithin(panel);
  if (items.length === 0) {
    e.preventDefault();
    panel.focus({ preventScroll: true });
    return;
  }
  const firstItem = items[0];
  const lastItem = items[items.length - 1];
  const active = document.activeElement;
  const outside = !panel.contains(active);
  if (e.shiftKey && (active === firstItem || active === panel || outside)) {
    e.preventDefault();
    lastItem.focus({ preventScroll: true });
  } else if (!e.shiftKey && (active === lastItem || outside)) {
    e.preventDefault();
    firstItem.focus({ preventScroll: true });
  }
}

// The stack of open overlays, and the one keydown listener that serves it

interface OverlayEntry {
  panel: React.RefObject<HTMLElement | null>;
  close: () => void;
}

/** Open overlays, oldest first. */
const OPEN_OVERLAYS: OverlayEntry[] = [];

/**
 * ONE document listener for every overlay, answering for the topmost only.
 *
 * With a listener per overlay, two stacked ones (a confirm over an editor, a
 * lightbox over an edit dialog) both hear the same Escape on the same node,
 * and `stopPropagation` does nothing about a sibling listener there, so one
 * press closed both and the editor behind lost a half-typed edit. Deciding in
 * one place, from one stack, makes that impossible whatever order the
 * listeners would have run in. Escape is stopped here so the shortcut system's
 * window listener never also clears a selection behind the overlay.
 *
 * It is on `document` in the bubble phase, after the element under focus has
 * had its say, so a widget inside an overlay that handles its own Escape (a
 * suggestion list, say) is not pre-empted by the overlay closing.
 */
function onOverlayKeyDown(e: KeyboardEvent): void {
  const top = OPEN_OVERLAYS[OPEN_OVERLAYS.length - 1];
  if (!top) return;
  if (e.key === "Escape") {
    e.stopPropagation();
    top.close();
    return;
  }
  if (e.key !== "Tab") return;
  // A popover opened from inside an overlay is portalled to the body, outside the panel, but it
  // is part of it: it steers its own Tab (see `Popover`).
  if (document.activeElement?.closest("[data-overlay-popover]")) return;
  const panel = top.panel.current;
  if (panel) trapTab(e, panel);
}

function pushOverlay(entry: OverlayEntry): void {
  OPEN_OVERLAYS.push(entry);
  if (OPEN_OVERLAYS.length === 1) document.addEventListener("keydown", onOverlayKeyDown);
}

function removeOverlay(entry: OverlayEntry): void {
  const at = OPEN_OVERLAYS.indexOf(entry);
  if (at !== -1) OPEN_OVERLAYS.splice(at, 1);
  if (OPEN_OVERLAYS.length === 0) document.removeEventListener("keydown", onOverlayKeyDown);
}

export interface OverlayOptions {
  /** Whether the overlay is showing. Everything below applies only while it is. */
  open: boolean;
  /** Called for Escape. Held in a ref, so an inline function is fine. */
  onClose: () => void;
  /** The element Tab is kept inside, and the fallback for initial focus. */
  panelRef: React.RefObject<HTMLElement | null>;
  /**
   * Where focus goes back to on close. Wins over "whatever had focus when it
   * opened", which can be an element about to re-render away, or `body` in a
   * browser that does not focus a button on click.
   */
  triggerRef?: React.RefObject<HTMLElement | null>;
  /**
   * The control to focus on open. Called once, as the overlay opens; return
   * nothing to fall back to the panel itself.
   */
  initialFocus?: () => HTMLElement | null | undefined;
  /**
   * For a panel that stays in the DOM while closed (the drawer slides off
   * screen rather than unmounting): keeps it `inert` while closed, so its
   * links are not in the tab order. React 18 does not know the attribute, so
   * it is set on the node directly. Runs before the focus step, which needs
   * the panel focusable already.
   */
  inertWhenClosed?: boolean;
}

/**
 * The behaviour every overlay shares: see the note at the top of this file.
 * Call it in the component that owns the panel, and pass the panel's ref.
 */
export function useOverlay(options: OverlayOptions): void {
  const { open, inertWhenClosed } = options;
  // Held in a ref so the effect below can stay keyed on `open` alone: an
  // inline `onClose` is a new function every render, and re-running the
  // effect on each one would re-steal focus mid-typing.
  const latest = React.useRef(options);
  latest.current = options;

  // The page behind stops scrolling, which is what `aria-modal` promises
  // assistive tech and now holds for a mouse and a trackpad too.
  useScrollLock(open);

  React.useEffect(() => {
    if (!inertWhenClosed) return;
    const el = latest.current.panelRef.current;
    if (!el) return;
    if (open) el.removeAttribute("inert");
    else el.setAttribute("inert", "");
  });

  React.useEffect(() => {
    if (!open) return;
    const { panelRef, triggerRef, initialFocus } = latest.current;
    // Remember where focus was BEFORE the overlay took it, so closing by any
    // route (Escape, the backdrop, a close button, a link inside it, or the
    // caller flipping `open` after a save) puts it back.
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const trigger = triggerRef?.current ?? null;

    (initialFocus?.() ?? panelRef.current)?.focus({ preventScroll: true });

    const entry: OverlayEntry = { panel: panelRef, close: () => latest.current.onClose() };
    pushOverlay(entry);

    return () => {
      removeOverlay(entry);
      // Nothing to return to when focus started on `body`: focusing it is a no-op.
      const restoreTo = trigger ?? previouslyFocused;
      if (restoreTo && restoreTo !== document.body && document.contains(restoreTo)) {
        restoreTo.focus({ preventScroll: true });
      }
    };
  }, [open]);
}
