import * as React from "react";

import { cn } from "@/lib/utils";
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
    <p className={cn("m-0 font-sans text-caption leading-[1.45] text-dim-2", className)} {...props}>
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
  return <span aria-hidden className={cn("sk block rounded-sm", className)} {...props} />;
}

/** A soft track at the bar's exact height, so nothing reflows on the swap. */
export function BarSkeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("sk block h-track rounded-pill", className)} />;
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
        "mx-auto flex max-w-[460px] flex-col items-center gap-10 py-26 text-center",
        className
      )}
    >
      <span
        aria-hidden
        className="mb-4 grid h-64 w-64 place-items-center rounded-pill bg-ink-wash text-ink"
      >
        <Icon name={icon ?? "plus"} size={26} className="[stroke-width:1.7]" />
      </span>
      <h3 className="m-0 font-disp text-h3 leading-[1.2] tracking-disp text-ink">{title}</h3>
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
  const retryControl = onRetry ? (
    <LinkButton onClick={onRetry} disabled={retrying} aria-busy={retrying || undefined} tone="ink">
      {retrying ? "Trying again…" : "Try again"}
    </LinkButton>
  ) : null;
  const actions =
    action && retryControl ? (
      <div className="flex flex-wrap items-center gap-14">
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
        "flex max-w-[560px] items-start gap-12 rounded-notice border-hair p-14 pr-18",
        tone === "alert"
          ? "border-[color-mix(in_srgb,var(--alert)_35%,var(--rule))] bg-[color-mix(in_srgb,var(--alert)_9%,var(--surface))]"
          : "border-rule bg-surface",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-2 grid h-22 w-22 flex-none place-items-center rounded-pill",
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

/**
 * One place for the four states of a query: loading (a skeleton shaped like the
 * result), error (a Notice with retry), empty (what belongs here and one
 * action) and ready. Anything not passed is skipped, so a screen adopts as much
 * of it as it needs.
 */
export function QueryState({
  isPending,
  isError,
  isEmpty = false,
  onRetry,
  retrying,
  skeleton,
  errorTitle = "Something went wrong loading this.",
  errorBody = "The app could not reach the server. Nothing has been lost.",
  empty,
  children,
}: {
  isPending: boolean;
  isError: boolean;
  isEmpty?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
  skeleton?: React.ReactNode;
  errorTitle?: React.ReactNode;
  errorBody?: React.ReactNode;
  empty?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (isPending) return <>{skeleton ?? <Skeleton className="h-[120px] w-full" />}</>;
  if (isError) {
    return <Notice title={errorTitle} body={errorBody} onRetry={onRetry} retrying={retrying} />;
  }
  if (isEmpty && empty) return <>{empty}</>;
  return <>{children}</>;
}
