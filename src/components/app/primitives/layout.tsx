import * as React from "react";

import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";

/**
 * Page and panel furniture: the containers everything else sits in.
 *
 * Depth comes from surface and hairline, never from shadows: a panel is a
 * half-step lighter than the page (--surface) with a 1px --rule hairline.
 */

export function Panel({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-panel border-hair border-rule bg-surface p-24 max-sm:p-18",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A `Panel` whose body starts collapsed (or open, via `defaultOpen`) behind
 * a click on its own header. For supporting/audit-detail content that
 * doesn't need to compete with the primary content on a page for attention
 * on first load (a lots table under a holdings summary, a tax deduction
 * editor under the regime comparison a visit is usually actually for),
 * everything is still one click away, just not fighting for the same amount
 * of visual weight as the thing the page is for. `meta` stays visible even
 * collapsed (e.g. a count), so the header alone answers "is there anything
 * here worth opening."
 */
export function CollapsiblePanel({
  title,
  meta,
  defaultOpen = false,
  children,
  className,
  id,
  open: controlledOpen,
  onOpenChange,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Forwarded to the root `Panel`: lets another screen deep-link here
   * (e.g. an anchor href="#this-id") the same way a plain `Panel` would. */
  id?: string;
  /**
   * Controlled mode. Pass this when the open state has to outlive the panel
   * itself (a parent that can briefly stop rendering it during a refetch) or
   * be set from outside (a deep link that should land on it opened). Without
   * it the panel keeps its own state, as before.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const bodyId = React.useId();
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Panel id={id} className={className}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="tap mb-0 flex w-full items-center justify-between gap-14 bg-transparent p-0 text-left"
      >
        <SectionLabel>{title}</SectionLabel>
        <span className="flex items-center gap-10">
          {meta ? <SectionLabel className="text-right">{meta}</SectionLabel> : null}
          <Icon
            name="chevronDown"
            size={14}
            className={cn("transition-transform duration-hover ease-out", open && "rotate-180")}
          />
        </span>
      </button>
      {open ? (
        <div id={bodyId} className="reveal-in mt-14">
          {children}
        </div>
      ) : null}
    </Panel>
  );
}

/**
 * A small quiet label: sentence case, Geist, --dim-2 (5.71:1, so it can hold a
 * real sentence). For the title of a panel use `PanelHeader`, which sets the
 * title as a display heading and keeps this for the supporting meta text.
 */
export function SectionLabel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("block font-sans text-caption font-medium text-dim-2", className)}
      {...props}
    >
      {children}
    </span>
  );
}

export function PanelHeader({
  title,
  meta,
  id,
  className,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  id?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("mb-14 flex items-baseline justify-between gap-14", className)}>
      <h2 id={id} className="m-0 font-disp text-h4 text-ink">
        {title}
      </h2>
      {meta ? <SectionLabel className="text-right">{meta}</SectionLabel> : null}
      {children}
    </div>
  );
}

/** The footnote strip under a panel's content. Hairline above, mono, --dim. */
export function PanelFooter({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "m-0 mt-14 flex items-center gap-8 border-t border-rule pt-12",
        "font-sans text-caption text-dim-2",
        className
      )}
    >
      {children}
    </p>
  );
}

/** A grid of panels. 7fr/5fr on the desktop dashboard, even elsewhere. */
export function PanelGrid({
  className,
  children,
  cols = "even",
}: {
  className?: string;
  children: React.ReactNode;
  cols?: "even" | "wide-left" | "wide-right";
}) {
  return (
    <div
      className={cn(
        "grid gap-22",
        cols === "even" && "lg:grid-cols-2",
        cols === "wide-left" && "lg:grid-cols-[7fr_5fr]",
        cols === "wide-right" && "lg:grid-cols-[5fr_7fr]",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * The right-hand side of a page's own `grid items-start gap-22
 * xl:grid-cols-[7fr_5fr]` split (an add/edit form, mostly, sometimes a few
 * stacked panels, see Settings). At `xl` and up it sticks below the page's
 * own top padding and scrolls on its own once its content outgrows the room
 * that's left, instead of either scrolling away above the fold while the
 * wider column still has more below it, or (its old failure mode here: it
 * used to be `sticky` with no height cap at all) hanging off the bottom of
 * the screen with no way to reach the rest. Below `xl` it's a plain block,
 * both columns already stack there and share the page's own scroll, which is
 * correct on a narrow screen.
 *
 * `top-32` matches `ProtectedLayout`'s own `<main>` top padding at this
 * breakpoint (`lg:pt-32`, unchanged going into `xl`), so the panel settles
 * exactly where it started once it's scrolled into its stuck position rather
 * than jumping flush to the very top of the viewport. `76px` is that same
 * 32px plus `<main>`'s `pb-44` bottom padding, so this column's own
 * scrollbar (once it needs one) never runs its content under that padding.
 */
export function PinnedColumn({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "xl:sticky xl:top-32 xl:max-h-[calc(100vh-76px)] xl:self-start xl:overflow-y-auto",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * The slim top of an Instrument, Ledger or Index page: the one `h1`, an optional
 * meta line under it, actions on the right and an optional `leading` slot above the
 * title (the month switcher sits there on a month-scoped page).
 */
export function TitleBar({
  title,
  meta,
  actions,
  leading,
  className,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  leading?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-24", className)}>
      {leading ? <div className="mb-10">{leading}</div> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-10">
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-h2 text-ink sm:text-h1">
            {title}
          </h1>
          {meta ? <p className="m-0 mt-4 text-caption text-dim-2">{meta}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-8">{actions}</div> : null}
      </div>
    </header>
  );
}

/**
 * The heading of a page section: the "Where your income goes" style. An `h2` (or the
 * level you pass in `as`) with an optional right-aligned caption.
 */
export function SectionHead({
  id,
  title,
  caption,
  as: Tag = "h2",
  className,
}: {
  id?: string;
  title: React.ReactNode;
  caption?: React.ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-14 flex flex-wrap items-baseline justify-between gap-x-14 gap-y-4",
        className
      )}
    >
      <Tag id={id} className="m-0 font-disp text-h3 text-ink">
        {title}
      </Tag>
      {caption ? <span className="font-sans text-caption text-dim-2">{caption}</span> : null}
    </div>
  );
}
