"use client";

import * as React from "react";

import { cn, FOCUS_RING } from "@/lib/utils";
import { FIELD } from "@/lib/overlay-styles";

/**
 * Sorted · Input
 *
 * shadcn/ui Input retokenised onto the Sorted field: hairline border, pill
 * radius, surface fill, 40px tall (44px on a phone). The shared look lives in
 * `FIELD` (lib/overlay-styles.ts), so a select and a date field match it.
 *
 * Two locked rules:
 *
 * 1. FONT SIZE NEVER DROPS BELOW 16px ON A PHONE. iOS zooms the viewport on
 *    focus at 15px and under, which yanks the layout sideways mid-flow.
 *    `FIELD` is 16px below `sm` and the 14.5px body size from `sm` up.
 *
 * 2. THE FOCUS RING IS AN OUTLINE, OFFSET OUTWARD: never a box-shadow ring.
 *    A zero-offset ring sits flush against the field's own 1.5px ink border
 *    and reproduces the forbidden 1.37:1 `--focus`-on-`--ink` adjacency. The
 *    field is transparent-filled, which makes this look safe; it is not, the
 *    border is the filled part. This shipped as a real defect once already.
 */
export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, invalid, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          FIELD,
          // Never outline:none without an equivalent replacement: the
          // replacement is the global :focus-visible outline, offset outward.
          FOCUS_RING,
          "disabled:opacity-[.55] disabled:cursor-default",
          invalid && "border-alert",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
