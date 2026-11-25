"use client";

import * as React from "react";

import { cn, FOCUS_RING } from "@/lib/utils";
import { FIELD } from "@/lib/overlay-styles";
import { Label } from "@/components/shadcn/label";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";

/**
 * Sorted · form controls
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

/** A form's field grid. One column on a phone, two from `sm` up. */
export function FieldGrid({
  className,
  children,
  cols = 2,
}: {
  className?: string;
  children: React.ReactNode;
  cols?: 1 | 2 | 3;
}) {
  return (
    <div
      className={cn(
        "grid gap-14",
        cols === 2 && "sm:grid-cols-2",
        cols === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        className
      )}
    >
      {children}
    </div>
  );
}

/** The row a form's submit button sits on. Hairline above, right-aligned. */
export function FormActions({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mt-22 flex flex-wrap items-center justify-end gap-12 border-t border-rule pt-18",
        // On a phone the buttons are full width, the main action on top.
        "max-sm:flex-col-reverse max-sm:items-stretch",
        className
      )}
    >
      {children}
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

/**
 * A partly-typed rupee figure: digits, at most one point, an optional leading
 * minus. Deliberately permissive about being INCOMPLETE ("", "-", "12.") so
 * the field can be typed into from the left without a character being
 * swallowed halfway through.
 */
const MONEY_DRAFT = /^-?\d*(\.\d*)?$/;

/**
 * The most whole-rupee digits a field accepts. The API refuses anything past 1,000 crore
 * (past 2^53 a number cannot hold a rupee), so a typed or pasted figure stops at 10 digits
 * instead of failing on save with a message that names no reason.
 */
const MAX_INTEGER_DIGITS = 10;

/**
 * A partly-typed figure held to the limits: a longer fraction is cut to `decimals` (a
 * paisa has no third decimal), a whole part past the digit limit is refused (`null`).
 */
function withinLimits(draft: string, decimals: number): string | null {
  const negative = draft.startsWith("-");
  const [whole = "", fraction] = draft.replace("-", "").split(".");
  if (whole.length > MAX_INTEGER_DIGITS) return null;
  const kept = fraction === undefined ? whole : `${whole}.${fraction.slice(0, decimals)}`;
  return negative ? `-${kept}` : kept;
}
/**
 * A money input.
 *
 * Set in the mono face with tabular figures for the same reason every other
 * rupee figure is: so the digits you type line up with the digits the product
 * prints back at you.
 *
 * NOT `type="number"`. A number input whose contents the browser cannot parse
 * reports `.value` as the EMPTY STRING while still showing what was typed, so
 * a stray letter (an "e", which a number input accepts as exponent notation,
 * or a second point) left the person looking at "12e" above "Enter an amount"
 * with no way to see what the app thought was wrong: the app genuinely saw an
 * empty field. A text input with `inputMode="decimal"` gets the same numeric
 * keypad on a phone, keeps the minus sign, and never disagrees with itself
 * about what it holds. What can be typed into it is filtered here instead, so
 * every caller's `Number(value)` sees exactly what the person can see.
 *
 * `min` is honoured to the extent of refusing a minus sign where a negative
 * would be rejected anyway (a goal target, a budget limit); the callers still
 * range-check on submit, which is where a real message belongs.
 *
 * THE SCROLL WHEEL. A focused number input steps its value on every wheel
 * tick, so scrolling a long dialog past a focused amount quietly changed it.
 * A wheel over a focused field blurs it instead, and the page scrolls as the
 * person meant it to. Kept now that the field is text: it costs nothing and
 * the habit it protects is the reader's, not the browser's.
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & {
    invalid?: boolean;
    /** Decimal places accepted: 2 for rupees, 4 for a per-unit price (fund NAVs). */
    decimals?: number;
  }
>(function MoneyInput({ className, onWheel, onChange, min, decimals = 2, ...props }, ref) {
  const allowNegative = min === undefined || Number(min) < 0;
  return (
    <Input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      min={min}
      className={cn("money", className)}
      onWheel={(e) => {
        if (document.activeElement === e.currentTarget) e.currentTarget.blur();
        onWheel?.(e);
      }}
      onChange={(e) => {
        // Grouping commas, spaces and the rupee sign are stripped before the check, so a
        // pasted "1,00,000", " 250 " or "₹5,000" (what a statement or a message gives you)
        // lands as 100000, 250 and 5000. Refusing the whole paste left the field empty.
        const next = e.target.value.replace(/[₹,\s]/g, "");
        // A rejected keystroke simply never reaches the caller's state, and a
        // controlled input re-renders with what it had: the character does not
        // appear, rather than appearing and being invisible to the code.
        if (!MONEY_DRAFT.test(next)) return;
        const limited = withinLimits(next, decimals);
        if (limited === null) return;
        if (!allowNegative && limited.startsWith("-")) return;
        // Callers read `e.target.value`, so hand them the cleaned text.
        if (limited !== e.target.value) e.target.value = limited;
        onChange?.(e);
      }}
      {...props}
    />
  );
});

export const DateInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function DateInput({ className, ...props }, ref) {
  return <Input ref={ref} type="date" className={cn("font-num", className)} {...props} />;
});

/**
 * A checkbox drawn as a small square in the house stroke.
 *
 * The native input is kept and only its paint is replaced (`appearance-none`),
 * so it stays a real checkbox: space toggles it, a label click reaches it, and
 * a screen reader announces its state without any aria plumbing.
 */
export function Checkbox({
  id,
  label,
  helper,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: React.ReactNode;
  helper?: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-start gap-12", className)}>
      {/* A label, not a span: the 22px box is small for a thumb, and `tap` puts a 44px
          hit area around it that a tap forwards to the input. The text label beside it is
          a second label for the same input, which is fine. */}
      <label htmlFor={id} className="tap relative mt-2 grid h-22 w-22 flex-none place-items-center">
        <input
          id={id}
          type="checkbox"
          className={cn(
            "peer h-22 w-22 appearance-none rounded-xs border-panel border-ink bg-transparent",
            "checked:bg-ink",
            FOCUS_RING,
            "disabled:cursor-default disabled:opacity-[.55]"
          )}
          {...props}
        />
        <Icon
          name="check"
          size={13}
          className="pointer-events-none absolute text-bg opacity-0 peer-checked:opacity-100"
        />
      </label>
      <label htmlFor={id} className="min-w-0 select-none text-body-s text-ink">
        {label}
        {helper ? (
          <span className="mt-2 block font-sans text-caption leading-[1.45] text-dim-2">
            {helper}
          </span>
        ) : null}
      </label>
    </div>
  );
}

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
