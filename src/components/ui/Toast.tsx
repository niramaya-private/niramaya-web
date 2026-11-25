"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { LinkButton } from "@/components/app/link-button";

/**
 * Sorted · toasts
 *
 * A toast here is a small ink block (the `ink-stage` remap, so every token inside
 * reads on dark) with the notice radius and a soft lift, because it arrives over
 * whatever the page was showing and has to stand off it. No coloured fill behind
 * the words.
 *
 * Success and failure are told apart by a BADGE, not by tinting the surface.
 * A green card and a red card differ only in hue, which is the one channel that
 * cannot be relied on; a tick and a bang differ in shape, which survives
 * greyscale, deuteranopia, and a glance from across the desk.
 *
 * --alert is 6.90:1 and appears on the failure badge only. It is not a
 * decorative colour and it never fills a whole surface.
 *
 * ANNOUNCEMENT. The live region is `polite` and it is in the DOM from first
 * render: a live region inserted at the same moment as its content is
 * frequently missed by screen readers, because there was nothing to observe
 * until the change had already happened.
 */

/**
 * A single follow-up a toast can offer, e.g. "Undo" after a delete. Running
 * it also dismisses the toast, so the offer cannot be taken twice.
 */
export interface ToastAction {
  label: string;
  /** Marks the offer as an Undo, so the `u` shortcut can press it. */
  undo?: boolean;
  onClick: () => void;
}

export interface ToastOptions {
  action?: ToastAction;
  /** Overrides the default 5s. A toast carrying an action gets longer by
   * default, because reading it AND reaching the button takes longer than
   * reading alone. */
  durationMs?: number;
}

interface Toast {
  id: number;
  message: string;
  variant: "error" | "success";
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (message: string, variant?: Toast["variant"], options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DISMISS_AFTER_MS = 5000;
const DISMISS_WITH_ACTION_AFTER_MS = 8000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t: tr } = useT();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const showToast = useCallback(
    (message: string, variant: Toast["variant"] = "error", options: ToastOptions = {}) => {
      // Date.now() collides when two toasts fire inside the same millisecond,
      // which happens on a mutation that reports twice, and React then renders
      // two children with the same key.
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, variant, action: options.action }]);
      const duration =
        options.durationMs ?? (options.action ? DISMISS_WITH_ACTION_AFTER_MS : DISMISS_AFTER_MS);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration)
      );
    },
    [dismiss]
  );

  // Clear every pending timer on unmount, so a navigation mid-toast cannot
  // call setState on a component that is gone.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((t) => clearTimeout(t));
      pending.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-18 bottom-18 z-[60] flex flex-col items-end gap-12 sm:inset-x-auto sm:right-32 sm:bottom-32"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "ink-stage pointer-events-auto flex w-full max-w-[420px] items-start gap-12",
              "rounded-notice p-14 pr-10 shadow-[0_14px_36px_-16px_rgb(26_26_26/0.5)]",
              "animate-[toast-in_240ms_cubic-bezier(.23,1,.32,1)_both] motion-reduce:animate-none"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-2 grid h-22 w-22 flex-none place-items-center rounded-pill",
                t.variant === "error" ? "bg-alert text-bg" : "bg-bucket-invest text-on-bucket"
              )}
            >
              <Icon name={t.variant === "error" ? "alert" : "check"} size={13} />
            </span>
            <p className="m-0 min-w-0 flex-1 pt-2 text-body-s leading-[1.4] text-ink">
              {t.message}
            </p>
            {t.action ? (
              <LinkButton
                // Lets the `u` shortcut press the newest Undo on offer.
                data-toast-undo={t.action.undo ? "" : undefined}
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                tone="ink"
                className="flex-none pt-2 text-body-s font-semibold"
              >
                {t.action.label}
              </LinkButton>
            ) : null}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label={tr("common.dismiss")}
              className="tap grid h-[26px] w-[26px] flex-none place-items-center rounded-pill bg-transparent text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"
            >
              <Icon name="close" size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
