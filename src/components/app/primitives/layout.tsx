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

/** The page header's colour field. `ink` is the neutral one; the four buckets are the only loud colours. */
export type HeaderTone = "ink" | "fixed" | "invest" | "savings" | "guiltfree";

const TONE_FIELD: Record<HeaderTone, string> = {
  ink: "bg-rail text-rail-ink",
  fixed: "bg-bucket-fixed text-on-bucket",
  invest: "bg-bucket-invest text-on-bucket",
  savings: "bg-bucket-savings text-on-bucket",
  guiltfree: "bg-bucket-guiltfree text-on-bucket",
};

/**
 * Button classes for something sitting ON a header field. The field is dark ink or a saturated
 * bucket, so the usual ink-on-cream pill would vanish: `solid` inverts, `ghost` outlines in the
 * field's own text colour.
 */
export function heroButtonClass(tone: HeaderTone, variant: "solid" | "ghost" = "solid"): string {
  const base =
    "inline-flex items-center gap-8 rounded-pill px-18 py-8 font-sans text-body-s font-semibold no-underline transition-colors duration-hover ease-out max-sm:min-h-44";
  if (variant === "ghost")
    return cn(base, "border-hair border-current bg-transparent hover:bg-black/10");
  return tone === "ink"
    ? cn(base, "bg-rail-ink text-rail hover:opacity-90")
    : cn(base, "bg-on-bucket text-rail-ink hover:opacity-90");
}

/** A small pill of context on a header field (a count, a status). `fill` is the emphasised one. */
export function HeroChip({
  tone,
  fill = false,
  children,
}: {
  tone: HeaderTone;
  fill?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "inline-flex items-center rounded-pill px-14 py-6 font-sans text-caption font-semibold",
        fill
          ? tone === "ink"
            ? "bg-rail-ink text-rail"
            : "bg-on-bucket text-rail-ink"
          : "border-hair border-current"
      )}
    >
      {children}
    </li>
  );
}

/**
 * The top of every screen.
 *
 * Without `tone` it is the plain title line (sentence-case helper under it). With `tone` it is the
 * redesigned colour-field header: a big Bricolage title, one line of description, a row of chips
 * and the primary actions, with optional abstract artwork (`art`, an inline SVG) on the right.
 * Screens migrate to the field header one at a time by passing `tone`.
 *
 * Artwork rules: geometric, flat, ink plus the four bucket colours only, no people or faces, fully
 * contained in the header (nothing cropped by the edge), and no white or cream discs. It is hidden
 * below `md` so it can never sit under the title on a phone.
 */
export function PageHeader({
  title,
  meta,
  actions,
  tone,
  art,
  artOnPhone = false,
  chips,
  className,
}: {
  title: React.ReactNode;
  /** One line of description (hero) or context (plain). */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: HeaderTone;
  art?: React.ReactNode;
  /** Also draw the art under the text on a phone, where the side art is hidden. */
  artOnPhone?: boolean;
  /** `HeroChip`s, rendered in one row under the description. Hero only. */
  chips?: React.ReactNode;
  className?: string;
}) {
  if (!tone) {
    return (
      <div className={cn("mb-24 flex flex-wrap items-end justify-between gap-22", className)}>
        <div className="min-w-0">
          <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp text-ink sm:text-h1">
            {title}
          </h1>
          {meta ? <p className="m-0 mt-8 font-sans text-caption text-dim-2">{meta}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-12">{actions}</div> : null}
      </div>
    );
  }
  return (
    <header
      className={cn(
        "relative isolate mb-24 overflow-hidden rounded-card px-22 py-24 sm:px-32 sm:py-26",
        TONE_FIELD[tone],
        className
      )}
    >
      {art ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-[min(46%,600px)] max-md:hidden [&>svg]:h-full [&>svg]:w-full"
        >
          {art}
        </div>
      ) : null}
      <div className="max-w-[min(100%,640px)]">
        <h1 className="m-0 font-disp text-[clamp(38px,6vw,76px)] font-extrabold leading-[.9] tracking-[-0.055em]">
          {title}
        </h1>
        {meta ? <p className="m-0 mt-10 max-w-[56ch] font-sans text-body">{meta}</p> : null}
        {chips || actions ? (
          <div className="mt-18 flex flex-wrap items-center gap-x-12 gap-y-10">
            {chips ? <ul className="m-0 flex list-none flex-wrap gap-8 p-0">{chips}</ul> : null}
            {actions ? <div className="flex flex-wrap items-center gap-10">{actions}</div> : null}
          </div>
        ) : null}
      </div>
      {art && artOnPhone ? (
        <div
          aria-hidden="true"
          className="pointer-events-none mt-18 h-[132px] md:hidden [&>svg]:h-full [&>svg]:w-full"
        >
          {art}
        </div>
      ) : null}
    </header>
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
          <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp text-ink sm:text-h1">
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
