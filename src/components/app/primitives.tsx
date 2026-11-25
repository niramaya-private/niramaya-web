"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";

/**
 * The shared surfaces
 *
 * Everything behind the login is built from these. Depth comes from strokes,
 * never from shadows: the only shadow in the whole system is the 2px flat
 * stamp under a primary button, and it is a stamp, not a lift.
 */

// ═══════════════════════════════════════════════════════════════════════════
// Panel · the container
// ═══════════════════════════════════════════════════════════════════════════

export function Panel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-card border-panel border-rule bg-[color:var(--panel)] p-22",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}


/**
 * The § label. Mono, uppercase, tracked, --dim.
 *
 * --dim is 4.37:1 and fails AA at body size, which is exactly why it is
 * confined to this: a mono micro-label, never a sentence. If the string you
 * are about to set has a verb in it, you want `<Helper>` instead.
 */
export function SectionLabel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("block font-num text-label uppercase text-dim", className)}
      {...props}
    >
      {children}
    </span>
  );
}

/** Sentence-length secondary text. --dim-2 at 5.71:1: passes AA at any size. */
export function Helper({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("m-0 font-sans text-caption leading-[1.45] text-dim-2", className)} {...props}>
      {children}
    </p>
  );
}


// ═══════════════════════════════════════════════════════════════════════════
// Figures · ink colours totals, always
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A font size that lets `text` fit the width of its container, capped at
 * `maxPx` and floored at `minPx`.
 *
 * WHY NOT BREAKPOINTS. A viewport breakpoint says nothing about the box a
 * figure actually sits in: at 1024px a column can be about
 * 350px wide, and a 108px figure ran out of its panel. `cqi` is 1% of the nearest
 * `container-type: inline-size` ancestor (the wrapper `FitFigure` renders),
 * and a figure is set in a monospaced face, so its width is simply
 * characters × advance. 0.62em is Geist Mono's advance plus the tracking,
 * measured, with a little room to spare.
 */
function fitFigureFontSize(text: string, maxPx: number, minPx = 28): string {
  const chars = Math.max(1, Array.from(text).length);
  const perChar = 100 / (chars * 0.62);
  return `clamp(${minPx}px, ${perChar.toFixed(2)}cqi, ${maxPx}px)`;
}

/**
 * The wrapper every big figure sits in: a block-level size container, so the
 * figure inside can be sized against the panel's width (see
 * `fitFigureFontSize`). `sizeText` is what the width is computed from, for a
 * figure whose rendered text changes as it animates (the count-up).
 */
export function FitFigure({
  sizeText,
  maxPx,
  minPx,
  className,
  wrapperClassName,
  children,
  ...props
}: {
  sizeText: string;
  maxPx: number;
  minPx?: number;
  wrapperClassName?: string;
} & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <div className={cn("w-full min-w-0 [container-type:inline-size]", wrapperClassName)}>
      <p
        className={cn("figure m-0 whitespace-nowrap leading-[1.05]", className)}
        style={{ fontSize: fitFigureFontSize(sizeText, maxPx, minPx) }}
        {...props}
      >
        {children}
      </p>
    </div>
  );
}





// ═══════════════════════════════════════════════════════════════════════════
// Rows
// ═══════════════════════════════════════════════════════════════════════════




// ═══════════════════════════════════════════════════════════════════════════
// The bar
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A track and a fill: ink outline, a pill, the fill clipped inside it. It renders at its final value on first
 * paint and never animates from zero.
 */
export function Bar({
  percent,
  fill,
  label,
  className,
}: {
  percent: number;
  /** A Tailwind background utility: always a palette token, never a raw hex. */
  fill: string;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("relative h-track overflow-hidden rounded-pill border-panel border-ink bg-transparent", className)}
    >
      <div className={cn("h-full w-full", fill)} style={{ transform: `translateX(${clamped - 100}%)` }} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// States · loading, empty, error
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The skeleton. The ONE keyframe in the system: 1150ms, --ease-in-out,
 * opacity .34 → .72, and the one thing removed outright under reduced motion,
 * because a pulsing block is exactly the kind of unrequested movement that rule
 * exists to stop.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-hidden
      className={cn(
        "block rounded-pill bg-dim",
        "animate-chip-pulse motion-reduce:animate-none motion-reduce:opacity-50",
        className
      )}
      {...props}
    />
  );
}


/**
 * The empty state: one of the few places the authenticated app is allowed a
 * little delight. It is a sentence and a way forward, never a shrug.
 */
export function EmptyState({
  title,
  body,
  action,
  className,
}: {
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-14 py-26", className)}>
      <h3 className="m-0 font-disp text-h3 leading-[1.25] tracking-disp text-ink">{title}</h3>
      {body ? <Helper className="max-w-[42ch]">{body}</Helper> : null}
      {action}
    </div>
  );
}

/**
 * The notice: the only error surface in the product.
 *
 * `role="alert"` announces it. It is programmatically focusable because a
 * keyboard or screen-reader user otherwise has to hunt for the thing that just
 * changed. --alert is 6.90:1 and appears ONLY here and on a named overage: it
 * is not a decorative colour.
 */
export const Notice = React.forwardRef<
  HTMLDivElement,
  {
    title: React.ReactNode;
    body?: React.ReactNode;
    action?: React.ReactNode;
    tone?: "alert" | "quiet";
    className?: string;
    /**
     * A failed read that can simply be asked again. Renders a "Try again"
     * control in the action slot (after any `action` passed alongside it), so
     * "please try again shortly" is something a person can do from where they
     * are instead of reloading the whole page and losing their place.
     */
    onRetry?: () => void;
    /** The retry is in flight: the control holds itself busy rather than
     * being clicked a second time. */
    retrying?: boolean;
  }
>(function Notice({ title, body, action, tone = "alert", className, onRetry, retrying = false }, ref) {
  const { t } = useT();
  const retryControl = onRetry ? (
    <button
      type="button"
      onClick={onRetry}
      disabled={retrying}
      aria-busy={retrying || undefined}
      className="rounded-xs bg-transparent p-0 font-sans text-caption text-ink underline underline-offset-[3px] disabled:opacity-[.55]"
    >
      {retrying ? t("common.retrying") : t("common.retry")}
    </button>
  ) : null;
  const actions =
    action && retryControl ? (
      <div className="flex flex-wrap items-center gap-14">
        {action}
        {retryControl}
      </div>
    ) : (
      action ?? retryControl
    );
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={cn(
        "flex max-w-[560px] items-start gap-12 rounded-notice border-panel border-ink p-14 pr-18",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-2 grid h-22 w-22 flex-none place-items-center rounded-pill border-panel border-ink",
          tone === "alert" ? "bg-alert text-bg" : "bg-transparent text-ink"
        )}
      >
        <Icon name="alert" size={13} />
      </span>
      <div className="min-w-0">
        <p className="m-0 text-caption font-semibold leading-[1.25]">{title}</p>
        {body ? <Helper className="mt-2">{body}</Helper> : null}
        {actions ? <div className="mt-12">{actions}</div> : null}
      </div>
    </div>
  );
});

// ═══════════════════════════════════════════════════════════════════════════
// Page furniture
// ═══════════════════════════════════════════════════════════════════════════








// ═══════════════════════════════════════════════════════════════════════════
// Scroll lock · the page behind a dialog holds still
// ═══════════════════════════════════════════════════════════════════════════

/**
 * How many overlays currently want the page behind them frozen, and the inline
 * styles to put back when the last of them closes. Module scope, not per
 * component: a lightbox opened from inside an edit dialog is two locks on the
 * same page, and the inner one closing must not hand scrolling back while the
 * outer one is still open.
 */
let scrollLocks = 0;
let lockedStyles: { el: HTMLElement; overflow: string; paddingRight: string }[] = [];

/**
 * WHICH ELEMENT ACTUALLY SCROLLS. At `lg` and up the shell is `h-screen` and
 * `<main>` is the scroller, so freezing `document.body` alone does nothing;
 * below `lg` the document scrolls and `<main>` is a plain block. Both are
 * locked, which covers either arrangement without the dialog having to know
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
      }));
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
      }
      lockedStyles = [];
    };
  }, [active]);
}

// ═══════════════════════════════════════════════════════════════════════════
// Modal · a focused single-item editor, off the flow of whatever list it opened from
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A centred overlay panel: same accessible-dialog mechanics as the mobile
 * nav sheet in `ProtectedLayout.tsx` (Escape closes it, focus moves onto the
 * panel on open and back to whatever opened it on close, a click on the
 * backdrop closes it too), generalized into a reusable primitive instead of
 * being one-off to the nav.
 *
 * Deliberately not a new dependency (no Radix Dialog): this app has exactly
 * one existing accessible-overlay pattern already; this is that pattern with
 * the nav's specific chrome swept off it. `triggerRef` is the element focus
 * should return to on close (typically the button that opened this modal);
 * without it, a keyboard user who closes the modal is dropped back at the
 * top of the document instead of where they were.
 */
/** Open dialogs, oldest first. See `token` inside `Modal`. */
const MODAL_STACK: object[] = [];

export function Modal({
  open,
  onClose,
  title,
  triggerRef,
  initialFocusRef,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  triggerRef?: React.RefObject<HTMLElement | null>;
  /**
   * The control to focus on open, when it is not the first one in the body:
   * an editor opened to change one specific field (the category, from a
   * list's "Categorise" slot) should not make the person tab past five others.
   */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
}) {
  const { t } = useT();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  // This dialog's place in the stack of open ones. Escape and the Tab trap
  // belong to the TOPMOST dialog only: a confirm opened from inside an editor
  // is two document-level keydown listeners, and `stopPropagation` does
  // nothing about a sibling listener on the same node, so one Escape used to
  // close the question and the editor behind it together.
  const token = React.useRef({});
  // Held in a ref so the effect below can stay keyed on `open` alone: an
  // inline `onClose` is a new function every render, and re-running the
  // effect on each one would re-steal focus mid-typing.
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  // `aria-modal` tells assistive tech the page behind is inert; the scroll
  // lock makes that true for a mouse and a trackpad too.
  useScrollLock(open);

  React.useEffect(() => {
    if (!open) return;
    // Remember where focus was BEFORE the dialog took it, so closing by any
    // route (Escape, backdrop, the close button, or the caller flipping
    // `open` after a save) puts it back. `triggerRef` wins when given, since
    // the element that had focus can be one that is about to re-render away.
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const trigger = triggerRef?.current ?? null;

    // Initial focus goes to the first real control in the BODY (the field
    // the person opened this to change), not the close button in the header;
    // the panel itself only when the body has nothing focusable.
    const first = bodyRef.current ? focusableWithin(bodyRef.current)[0] : undefined;
    (initialFocusRef?.current ?? first ?? panelRef.current)?.focus();

    const mine = token.current;
    MODAL_STACK.push(mine);

    const onKey = (e: KeyboardEvent) => {
      if (MODAL_STACK[MODAL_STACK.length - 1] !== mine) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      // A focus trap: `aria-modal` tells assistive tech the page behind is
      // inert, and Tab has to agree with it, otherwise keyboard focus walks
      // out into controls hidden under the backdrop.
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = focusableWithin(panelRef.current);
      if (items.length === 0) {
        e.preventDefault();
        panelRef.current.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panelRef.current.contains(active);
      if (e.shiftKey && (active === firstItem || active === panelRef.current || outside)) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (active === lastItem || outside)) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const at = MODAL_STACK.indexOf(mine);
      if (at !== -1) MODAL_STACK.splice(at, 1);
      const restoreTo = trigger ?? previouslyFocused;
      if (restoreTo && document.contains(restoreTo)) restoreTo.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  // Portalled to `document.body` rather than rendered where the trigger
  // lives in the tree: `position: fixed` only escapes the DOM for LAYOUT,
  // not for paint/stacking order, which is still resolved by tree position.
  // A `position: sticky` ancestor elsewhere on the page (e.g. `PinnedColumn`)
  // has z-index:auto too, so without a portal it can end up painted (and
  // hit-tested) ABOVE this backdrop the moment it's later in the DOM than
  // wherever this modal happens to be nested — which silently broke both the
  // dimming and the click-blocking on any page with a sticky side column.
  // Rendering at `document.body`'s root sidesteps the whole ancestor chain,
  // so no future positioning change anywhere on the page can repeat this.
  return createPortal(
    <>
      <div aria-hidden className="fixed inset-0 z-50 bg-ink opacity-[.34]" onClick={onClose} />
      {/* A click on the empty area around the panel is a click on the
          backdrop too: this wrapper covers the whole viewport above it. */}
      <div
        className="fixed inset-0 z-[51] flex items-start justify-center overflow-y-auto p-18 pt-[10vh] sm:items-center sm:pt-18"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cn(
            "reveal-in w-full max-w-[440px] rounded-panel border-panel border-ink bg-bg p-22",
            "focus-visible:outline-none",
            className
          )}
        >
          <div className="mb-18 flex items-center justify-between gap-14">
            <SectionLabel id={titleId}>{title}</SectionLabel>
            <button
              type="button"
              onClick={onClose}
              className="grid h-32 w-32 flex-none place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
            >
              <Icon name="close" size={15} title={t("common.close")} />
            </button>
          </div>
          <div ref={bodyRef}>{children}</div>
        </div>
      </div>
    </>,
    document.body
  );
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
function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0 || el === document.activeElement
  );
}
