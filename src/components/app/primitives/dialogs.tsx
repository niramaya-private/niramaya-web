"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { Button } from "@/components/shadcn/button";
import {
  dialogProps,
  focusableWithin,
  OVERLAY_Z,
  OverlayPortal,
  useOverlay,
} from "@/components/app/overlay";
import { useT } from "@/i18n";
import { Helper } from "./feedback";

/**
 * A centred overlay panel, built on the shared overlay foundation
 * (`overlay.tsx`): Escape closes it (only the topmost when dialogs stack),
 * Tab stays inside it, focus moves into it on open and back to whatever
 * opened it on close, the page behind holds still, and a click on the
 * backdrop closes it too.
 *
 * Deliberately not a new dependency (no Radix Dialog): the foundation is the
 * app's one accessible-overlay pattern, and this is that pattern with the
 * editor's chrome on it. `triggerRef` is the element focus should return to on
 * close (typically the button that opened this modal); without it, focus goes
 * back to whatever had it at open, which can be an element that has since
 * re-rendered away.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  actions,
  footer,
  triggerRef,
  initialFocusRef,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** One sentence under the title: what this is for. */
  description?: React.ReactNode;
  /** Controls that sit in the title row beside the close button (a "Mark all read", say). */
  actions?: React.ReactNode;
  /**
   * Buttons pinned under the scrolling body, with a hairline above them. A form that scrolls
   * keeps its Save in reach this way. Omit it and put a `FormActions` at the end of the body.
   */
  footer?: React.ReactNode;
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
  const panelRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const { t } = useT();

  useOverlay({
    open,
    onClose,
    panelRef,
    triggerRef,
    // Initial focus goes to the first real control in the BODY (the field
    // the person opened this to change), not the close button in the header;
    // the panel itself only when the body has nothing focusable.
    initialFocus: () =>
      initialFocusRef?.current ?? (bodyRef.current ? focusableWithin(bodyRef.current)[0] : null),
  });

  if (!open) return null;

  return (
    <OverlayPortal>
      <div
        aria-hidden
        className={cn(
          "scrim-in fixed inset-0",
          OVERLAY_Z.modalScrim,
          "bg-[color-mix(in_srgb,var(--scrim)_calc(var(--scrim-modal)*100%),transparent)]"
        )}
        onClick={onClose}
      />
      {/* A click on the empty area around the panel is a click on the backdrop too: this
          wrapper covers the whole viewport above it. From `sm` the panel floats in the middle;
          on a phone it is a sheet standing on the bottom edge. */}
      <div
        className={cn(
          "fixed inset-0",
          OVERLAY_Z.modalPanel,
          "flex items-end justify-center sm:items-center sm:p-24"
        )}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          {...dialogProps({ labelledBy: titleId })}
          tabIndex={-1}
          className={cn(
            "modal-in flex w-full max-w-[460px] flex-col overflow-hidden bg-surface",
            "max-h-[calc(100dvh-48px)] rounded-panel border-hair border-rule",
            "max-sm:max-h-[min(92dvh,calc(100dvh-24px))] max-sm:rounded-b-none max-sm:border-b-0",
            "focus-visible:outline-none",
            className
          )}
        >
          <div className="flex flex-none items-start justify-between gap-14 border-b border-rule px-22 pb-14 pt-22 sm:px-24 sm:pt-24">
            <div className="min-w-0 pt-4">
              <h2
                id={titleId}
                className="m-0 font-disp text-h4 leading-[1.15] tracking-disp text-ink"
              >
                {typeof title === "string" ? title.replace(/^§\s*/, "") : title}
              </h2>
              {description ? (
                <p className="m-0 mt-4 max-w-[52ch] font-sans text-caption text-dim-2">
                  {description}
                </p>
              ) : null}
            </div>
            <div className="flex flex-none items-center gap-10">
              {actions}
              <button
                type="button"
                onClick={onClose}
                aria-label={t("common.close")}
                className="tap grid h-[36px] w-[36px] flex-none place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          </div>
          <div
            ref={bodyRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-22 pb-22 pt-18 sm:px-24 sm:pb-24 max-sm:pb-[max(22px,env(safe-area-inset-bottom))]"
          >
            {children}
          </div>
          {footer ? (
            <div className="flex flex-none flex-wrap items-center justify-end gap-12 border-t border-rule px-22 py-14 sm:px-24 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </OverlayPortal>
  );
}

// Confirm · the app's own "are you sure", instead of the browser's

export interface ConfirmRequest {
  /** The dialog heading. Name the thing, so the dialog is not a generic warning. */
  title: string;
  /** A sentence about what happens, and whether it can be undone. */
  body?: React.ReactNode;
  /** The verb on the button that goes ahead. Defaults to "Delete". */
  confirmLabel?: string;
  /** The way out. Defaults to "Cancel". */
  cancelLabel?: string;
}

/**
 * A confirm the product actually owns.
 *
 * `window.confirm` is the browser's, not ours: it is unstyled, it cannot name
 * anything in the product's own voice, it blocks the main thread, and on a
 * phone it arrives as a system sheet with the site's hostname above it. Every
 * destructive flow that cannot be handed an Undo instead asks here.
 *
 * Used as a pair: `confirm(...)` returns a promise that resolves true or
 * false, and `dialog` is rendered somewhere inside the component.
 *
 *   const { confirm, dialog } = useConfirm();
 *   onClick={async () => { if (await confirm({ title: "…" })) remove(); }}
 *   …
 *   {dialog}
 *
 * The CANCEL BUTTON IS THE ONE FOCUSED on open, and it sits away from where
 * the trigger was: nobody should destroy something by pressing Enter twice.
 */
export type Confirm = (request: ConfirmRequest) => Promise<boolean>;

export function useConfirm(): { confirm: Confirm; dialog: React.ReactNode } {
  const [pending, setPending] = React.useState<ConfirmRequest | null>(null);
  const resolveRef = React.useRef<((ok: boolean) => void) | null>(null);
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  const settle = React.useCallback((ok: boolean) => {
    resolveRef.current?.(ok);
    resolveRef.current = null;
    setPending(null);
  }, []);

  const confirm = React.useCallback((request: ConfirmRequest) => {
    // A second question while one is open answers the first with "no" rather
    // than leaving its promise hanging forever.
    resolveRef.current?.(false);
    setPending(request);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const dialog = pending ? (
    <Modal
      open
      onClose={() => settle(false)}
      title={pending.title}
      initialFocusRef={cancelRef}
      className="max-w-[420px]"
    >
      {pending.body ? <Helper className="max-w-[46ch]">{pending.body}</Helper> : null}
      <div className="mt-22 flex items-center justify-end gap-12 max-sm:flex-col-reverse max-sm:items-stretch">
        <Button
          ref={cancelRef}
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => settle(false)}
        >
          {pending.cancelLabel ?? "Cancel"}
        </Button>
        <Button type="button" size="sm" onClick={() => settle(true)}>
          {pending.confirmLabel ?? "Delete"}
        </Button>
      </div>
    </Modal>
  ) : null;

  return { confirm, dialog };
}

/**
 * A floating sheet that slides in from the left of the content area (beside the rail) or from the right of the window:
 * inset 16px from the edges, rounded, white, one soft shadow and a hairline. The page behind stays readable (at most a
 * barely there pine tint). Escape and a click outside close it; it leaves faster than it arrives. Same overlay
 * foundation as `Modal`: focus is trapped and returned. Used for the chat history, the rule editor and the patient peek.
 */
export function SidePanel({
  open,
  onClose,
  title,
  side = "right",
  width = 400,
  actions,
  triggerRef,
  initialFocus,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  side?: "left" | "right";
  width?: number;
  actions?: React.ReactNode;
  triggerRef?: React.RefObject<HTMLElement | null>;
  /** The control to focus on open, when it is not the first one. */
  initialFocus?: () => HTMLElement | null;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const { t } = useT();
  const [leaving, setLeaving] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // Leaving takes 150ms: the sheet plays its exit, then the caller is told.
  const requestClose = React.useCallback(() => {
    if (timer.current) return;
    setLeaving(true);
    timer.current = setTimeout(() => { timer.current = null; setLeaving(false); onClose(); }, 150);
  }, [onClose]);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useOverlay({ open, onClose: requestClose, panelRef, triggerRef, initialFocus });
  if (!open) return null;
  return (
    <OverlayPortal>
      <div aria-hidden className={cn("scrim-in fixed inset-0 bg-[color-mix(in_srgb,var(--scrim)_3%,transparent)]", OVERLAY_Z.modalScrim, leaving && "opacity-0 transition-opacity duration-[150ms]")} onClick={requestClose} />
      <div
        ref={panelRef}
        {...dialogProps({ labelledBy: titleId })}
        tabIndex={-1}
        style={{ width }}
        className={cn(
          "fixed bottom-[16px] top-[16px] flex max-w-[92vw] flex-col overflow-hidden rounded-[20px] border-hair border-[color-mix(in_srgb,var(--pine-2)_18%,transparent)] bg-surface shadow-[0_24px_60px_-20px_rgb(4_33_29/0.35),0_2px_8px_-2px_rgb(4_33_29/0.12)] focus-visible:outline-none",
          OVERLAY_Z.modalPanel,
          side === "left" ? "left-[248px]" : "right-[16px]",
          leaving ? (side === "left" ? "panel-out-left" : "panel-out-right") : side === "left" ? "panel-in-left" : "panel-in-right"
        )}
      >
        <div className="flex flex-none items-center justify-between gap-12 px-22 pb-12 pt-18">
          <h2 id={titleId} className="m-0 font-serif text-h3 font-medium text-ink">{title}</h2>
          <div className="flex items-center gap-8">
            {actions}
            <button type="button" onClick={requestClose} aria-label={t("common.close")} className="tap grid h-[34px] w-[34px] place-items-center rounded-pill bg-transparent text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink">
              <Icon name="close" size={15} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer ? <div className="flex flex-none items-center justify-end gap-12 border-t border-rule px-22 py-14">{footer}</div> : null}
      </div>
    </OverlayPortal>
  );
}
