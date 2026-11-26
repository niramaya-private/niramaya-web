"use client";

import * as React from "react";

import { cn, FOCUS_RING } from "@/lib/utils";
import { FIELD } from "@/lib/overlay-styles";
import { Label } from "@/components/shadcn/label";
import { Icon } from "@/components/app/icons";

/**
 * form controls
 *
 * The field: hairline border, pill radius, surface fill, 40px tall (44px on a
 * phone). Text is 14.5px, and 16px on a phone.
 *
 * 16px on a phone is not a style choice. Below it, iOS zooms the viewport the
 * moment a field takes focus and throws the layout sideways mid-entry.
 *
 * The focus ring is always an OUTLINE drawn OUTWARD. --focus on --ink measures
 * 1.37:1, so a ring sitting flush against a field's own ink border reproduces
 * exactly the adjacency that is invisible. Never `outline: none`, never a
 * box-shadow ring on anything with an ink border.
 */

// Field · label + control + helper, wired together

export function Field({
  id,
  label,
  helper,
  hint,
  action,
  error,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  /** Sentence-length guidance under the control. Always --dim-2. */
  helper?: React.ReactNode;
  /**
   * What is wrong with THIS field, shown under it in the alert colour and read out by a
   * screen reader. Use it instead of a toast: the message stays next to the thing to fix,
   * and several fields can be wrong at once. It replaces `helper` while it shows.
   */
  error?: React.ReactNode;
  /** A short mono note to the right of the label. */
  hint?: React.ReactNode;
  /** A small control in the label row, such as a dictate button. */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const errorId = `${id}-error`;
  // A component child (Input, Select...) takes `invalid` for its alert border; a plain DOM
  // element would put an unknown attribute on the page, so it only gets the aria hooks.
  const control =
    error && React.isValidElement(children)
      ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
          "aria-invalid": true,
          "aria-describedby": errorId,
          ...(typeof children.type === "string" ? {} : { invalid: true }),
        })
      : children;
  return (
    <div className={cn("flex min-w-0 flex-col gap-8", className)}>
      <div className="flex items-baseline justify-between gap-12">
        <Label htmlFor={id} variant="field">
          {label}
        </Label>
        {hint ? <span className="font-sans text-caption text-dim-2">{hint}</span> : null}
        {action ? <span className="-my-4 ml-auto">{action}</span> : null}
      </div>
      {control}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="m-0 font-sans text-caption leading-[1.45] text-alert"
        >
          {error}
        </p>
      ) : helper ? (
        <p className="m-0 font-sans text-caption leading-[1.45] text-dim-2">{helper}</p>
      ) : null}
    </div>
  );
}



/**
 * A NATIVE select, restyled.
 *
 * Deliberately not a listbox rebuilt in React. On a phone the native control
 * opens the platform's own wheel, it is keyboard-complete for free, it is
 * announced correctly by every screen reader, and it costs zero bytes. The
 * only thing worth taking from it is the browser's default arrow, which is
 * replaced by the house chevron.
 *
 * `appearance-none` removes the arrow but NOT the control's semantics, so the
 * focus ring, the keyboard behaviour and the accessibility tree are untouched.
 */
export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  invalid?: boolean;
};

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid, children, ...props },
  ref
) {
  return (
    <span className="relative block min-w-0">
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          FIELD,
          "appearance-none pr-44",
          FOCUS_RING,
          "disabled:cursor-default disabled:opacity-[.55]",
          invalid && "border-alert",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <Icon
        name="chevronDown"
        size={16}
        className="pointer-events-none absolute right-14 top-1/2 -translate-y-1/2 text-ink"
      />
    </span>
  );
});






// Segmented control · for a closed set of 2–4 options

/**
 * Radios drawn as one pill-shaped strip.
 *
 * Used where the option set is small, closed and worth showing at a glance:
 * expense/income, old/new regime. It is a `radiogroup` of real radio inputs,
 * so arrow keys work and the state is announced; only the paint is bespoke.
 */
export function Segmented<T extends string>({
  name,
  value,
  onChange,
  options,
  className,
  ariaLabel,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-2 rounded-pill border-panel border-ink bg-surface p-2",
        className
      )}
    >
      {options.map((option) => {
        const id = `${name}-${option.value}`;
        const active = value === option.value;
        return (
          <span key={option.value} className="relative">
            <input
              id={id}
              type="radio"
              name={name}
              value={option.value}
              checked={active}
              onChange={() => onChange(option.value)}
              className="peer absolute -inset-y-[3px] inset-x-0 h-[calc(100%+6px)] w-full cursor-pointer appearance-none rounded-pill"
            />
            <label
              htmlFor={id}
              className={cn(
                // 3px of border and 2px of padding a side: 40px tall, 45px on a phone so that the radio
                // input, which reaches 3px past the label each way, is a full 44px.
                "pointer-events-none flex min-h-[33px] cursor-pointer select-none items-center rounded-pill px-14 max-sm:min-h-[38px] max-sm:min-w-[44px] max-sm:justify-center",
                "font-sans text-body-s font-medium transition-colors duration-hover ease-out",
                active ? "bg-ink text-bg" : "text-dim-2 hover:text-ink",
                "peer-focus-visible:outline-focus peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-[3px]"
              )}
            >
              {option.label}
            </label>
          </span>
        );
      })}
    </div>
  );
}
