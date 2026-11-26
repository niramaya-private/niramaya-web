"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { Icon, type IconName } from "@/components/app/icons";
import { LinkButton } from "@/components/app/link-button";

/**
 * Loading, empty and error states, plus the sentence-length helper text they
 * are all written in.
 */

/** Sentence-length secondary text. --dim-2 at 5.71:1: passes AA at any size. */
export function Helper({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("m-0 font-sans text-caption leading-normal text-dim-2", className)} {...props}>
      {children}
    </p>
  );
}

/**
 * The skeleton: a soft block with a slow highlight sweeping across it (`.sk`
 * in globals.css). The sweep is the one thing removed outright under reduced
 * motion, because a moving block is exactly the kind of unrequested movement
 * that rule exists to stop. Shape it like the thing it stands in for.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span aria-hidden className={cn("sk block rounded-md", className)} {...props} />;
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
  icon,
}: {
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** The glyph in the soft circle above the title. Defaults to a plus. */
  icon?: IconName;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-narrow flex-col items-center gap-8 py-24 text-center",
        className
      )}
    >
      <span
        aria-hidden
        className="mb-4 grid h-64 w-64 place-items-center rounded-pill bg-ink-wash text-ink"
      >
        <Icon name={icon ?? "plus"} size={26} className="[stroke-width:1.7]" />
      </span>
      <h3 className="m-0 font-disp text-h3 leading-tight tracking-disp text-ink">{title}</h3>
      {body ? <Helper className="max-w-[42ch]">{body}</Helper> : null}
      {action ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-12">{action}</div>
      ) : null}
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
    /**
     * `status` for a notice that is information, not a failure (a calm heads-up
     * beside a form): announced politely instead of interrupting.
     */
    role?: "alert" | "status";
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
>(function Notice(
  { title, body, action, tone = "alert", role = "alert", className, onRetry, retrying = false },
  ref
) {
  const { t } = useT();
  const retryControl = onRetry ? (
    <LinkButton onClick={onRetry} disabled={retrying} aria-busy={retrying || undefined} tone="ink">
      {retrying ? t("common.retrying") : t("common.retry")}
    </LinkButton>
  ) : null;
  const actions =
    action && retryControl ? (
      <div className="flex flex-wrap items-center gap-16">
        {action}
        {retryControl}
      </div>
    ) : (
      (action ?? retryControl)
    );
  return (
    <div
      ref={ref}
      role={role}
      tabIndex={-1}
      className={cn(
        "flex max-w-form items-start gap-12 rounded-lg border-hair p-16",
        tone === "alert"
          ? "border-[color-mix(in_srgb,var(--alert)_35%,var(--rule))] bg-[color-mix(in_srgb,var(--alert)_9%,var(--surface))]"
          : "border-rule bg-surface",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-2 grid h-24 w-24 flex-none place-items-center rounded-pill",
          tone === "alert" ? "bg-alert text-bg" : "bg-ink-wash text-ink"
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
