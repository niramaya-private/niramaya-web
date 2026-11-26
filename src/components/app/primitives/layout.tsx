import * as React from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";

/**
 * Page and panel furniture: the containers everything else sits in. One frame for every page.
 *
 *   PageShell   centred column, the one place that sets side gutters, top padding and the 72px right lane kept clear for
 *               the floating agent button (it sits in that lane, never over content). width "dash" (1440) for dashboards, "reading" (1200) for
 *               list and form pages. `fill` makes the page exactly one window tall (the live consult).
 *   PageHeader  serif title left, actions right, optional meta line, optional tabs. Same top, same gap below, same
 *               height of the title row everywhere.
 *   Panel       the container: surface, hairline, 24px radius, 24px padding. Depth is a surface and a hairline,
 *               never a shadow.
 *   PanelHeader a panel's title row. SectionLabel is the small quiet caption.
 */

export function PageShell({
  width = "dash",
  fill = false,
  dock = true,
  className,
  children,
}: {
  width?: "dash" | "reading";
  /** Keep the right-hand 72px lane clear for the floating agent button. Off on the two pages that have no agent. */
  dock?: boolean;
  /** Take the full height of the window (no page scroll), for screens that scroll inside their columns. */
  fill?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col pb-48 pl-gutter pt-32",
        dock ? "pr-dock" : "pr-gutter",
        width === "dash" ? (dock ? "max-w-page-dash-dock" : "max-w-page-dash") : dock ? "max-w-page-reading-dock" : "max-w-page-reading",
        fill ? "h-full min-h-0" : "min-h-full",
        className
      )}
    >
      {children}
    </div>
  );
}

/** The vertical rhythm between a page's blocks: 24px, always. */
export function Stack({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex min-w-0 flex-col gap-24", className)}>{children}</div>;
}

export function Panel({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-panel border-hair border-rule bg-surface p-panel", className)} {...props}>
      {children}
    </div>
  );
}

/** A small quiet label: sentence case, --dim-2 (5.71:1), so it can hold a real sentence. */
export function SectionLabel({ className, children, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn("block font-sans text-caption font-medium text-dim-2", className)} {...props}>
      {children}
    </span>
  );
}

/** A panel's title row: the title, and a meta caption (a count) on the right. */
export function PanelHeader({ title, meta, id, className, children }: { title: React.ReactNode; meta?: React.ReactNode; id?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("mb-16 flex min-h-32 items-center justify-between gap-16", className)}>
      <h2 id={id} className="m-0 min-w-0 font-disp text-h4 text-ink">{title}</h2>
      {meta != null ? <SectionLabel className="flex-none text-right">{meta}</SectionLabel> : null}
      {children}
    </div>
  );
}

/**
 * The top of every page: the one `h1` in the serif, a quiet line under it, actions on the right, and an optional
 * `back` link above (the chart) or `tabs` row below. The title row is always 48px tall and the block always ends
 * 24px above the content, so titles sit at the same height on every page.
 */
export function PageHeader({
  title,
  meta,
  actions,
  back,
  tabs,
  leading,
  className,
}: {
  /** Sits left of the title, 48px: an avatar. */
  leading?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  tabs?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-24 flex flex-none flex-col gap-8", className)}>
      {back ? (
        <Link href={back.href} className="inline-flex h-24 w-fit items-center gap-4 rounded-xs font-sans text-caption font-medium text-dim-2 no-underline hover:text-ink">
          <Icon name="chevronLeft" size={14} />{back.label}
        </Link>
      ) : null}
      <div className="flex min-h-48 items-center justify-between gap-24">
        <div className="flex min-w-0 items-center gap-16">
          {leading}
          <h1 className="m-0 min-w-0 truncate font-serif text-h1 text-ink">{title}</h1>
        </div>
        {actions ? <div className="flex flex-none items-center gap-8">{actions}</div> : null}
      </div>
      {meta ? <p className="m-0 max-w-prose font-sans text-caption text-dim-2">{meta}</p> : null}
      {tabs ? <div className="mt-8">{tabs}</div> : null}
    </header>
  );
}

/** A heading inside a page, between panels: an `h2` with an optional right-aligned caption. */
export function SectionHead({ id, title, caption, className }: { id?: string; title: React.ReactNode; caption?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-12 flex min-h-32 items-center justify-between gap-16", className)}>
      <h2 id={id} className="m-0 min-w-0 font-disp text-h4 text-ink">{title}</h2>
      {caption ? <span className="flex-none font-sans text-caption text-dim-2">{caption}</span> : null}
    </div>
  );
}
