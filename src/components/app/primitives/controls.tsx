"use client";

import * as React from "react";

import { cn, FOCUS_RING } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Nirmaya } from "@/components/mascot/Nirmaya";

/**
 * The controls every list page repeats: the search field with its mic, the filter chip, the pill tabs, the stat strip
 * and the empty box. One look, fixed sizes: field 40px, chip 32px, tabs 40px.
 */

/** A search field with a dictate mic. `onChange` gets the plain string. */
export function SearchField({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <label className={cn("relative block w-[320px] max-w-full", className)}>
      <span className="sr-only">{label}</span>
      <Icon name="search" size={16} className="pointer-events-none absolute left-16 top-1/2 -translate-y-1/2 text-dim-2" />
      <input
        type="search" data-primary-search value={value} onChange={(e) => onChange(e.target.value)} placeholder={label}
        className={cn("h-40 w-full rounded-pill border-hair border-line bg-surface pl-40 pr-44 font-sans text-body-s text-ink placeholder:text-dim-2", FOCUS_RING)}
      />
      <DictateButton className="absolute right-8 top-1/2 -translate-y-1/2" onText={(x) => onChange(appendText(value, x))} />
    </label>
  );
}

/** A toggle chip for a filter row. */
export function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-pressed={active} onClick={onClick}
      className={cn("inline-flex h-32 items-center whitespace-nowrap rounded-pill border-hair px-12 font-sans text-caption font-medium transition-colors duration-hover ease-out",
        active ? "border-transparent bg-ink text-bg" : "border-rule bg-surface text-ink hover:border-pine-2 hover:bg-ink-wash")}
    >
      {children}
    </button>
  );
}

/** Pill tabs: a closed set of views of one list. `count` is shown quietly after the label. */
export function PillTabs<T extends string>({ label, value, onChange, items }: {
  label: string; value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number; icon?: IconName; attention?: boolean }[];
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex h-40 items-center gap-4 rounded-pill border-hair border-line bg-surface p-4">
      {items.map((x) => (
        <button
          key={x.value} role="tab" aria-selected={value === x.value} onClick={() => onChange(x.value)}
          className={cn("inline-flex h-32 items-center gap-8 whitespace-nowrap rounded-pill px-16 font-sans text-body-s transition-colors duration-hover ease-out",
            value === x.value ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}
        >
          {x.icon ? <Icon name={x.icon} size={16} className="flex-none" /> : null}
          {x.label}
          {x.count ? <span className={cn("text-caption", x.attention ? "sev-check rounded-pill border-hair px-8 text-xs font-semibold" : value === x.value ? "opacity-70" : "")}>{x.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** A strip of figures with hairline dividers: the first thing under a page header on an index page. */
export function StatStrip({ items }: { items: { n: React.ReactNode; label: string }[] }) {
  return (
    <div className="grid divide-x divide-[var(--rule)] rounded-panel border-hair border-rule bg-surface" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((x) => (
        <div key={x.label} className="flex min-w-0 items-baseline gap-8 px-panel py-16">
          <span className="font-sans text-h2 font-semibold leading-none tracking-disp text-ink">{x.n}</span>
          <span className="truncate font-sans text-caption text-dim-2">{x.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Nothing here yet (or nothing matches): the mascot, one sentence, one way forward. */
export function EmptyBox({ title, body, action, className }: { title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-8 rounded-panel border-hair border-dashed border-line px-panel py-48 text-center", className)}>
      <Nirmaya state="idle" size={96} />
      <p className="m-0 mt-8 font-serif text-h3 font-medium text-ink">{title}</p>
      {body ? <p className="m-0 max-w-prose font-sans text-caption text-dim-2">{body}</p> : null}
      {action ? <div className="mt-8">{action}</div> : null}
    </div>
  );
}
