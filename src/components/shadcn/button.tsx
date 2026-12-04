"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Button
 *
 * shadcn/ui Button on the Niramaya tokens: deep pine fill, paper text, a lighter pine on hover, a pine focus ring
 * drawn outside the control. Three rules live here:
 * 1. The busy state never dims. A busy button keeps its full contrast and shows the lighter pine, so the label can
 *    still be read while it is in flight.
 * 2. Focus is an outline with an offset, never an inset ring.
 * 3. Colour comes only from tokens.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-8 whitespace-nowrap",
    "font-sans font-semibold",
    "border-panel border-ink rounded-pill",
    "cursor-pointer select-none",
    "transition-[transform,background-color,color,border-color] duration-hover ease-out",
    "disabled:cursor-default",
    // Reduced motion: the press still reads, it just stops moving.
    "motion-reduce:transition-none",
  ].join(" "),
  {
    variants: {
      variant: {
        /** Pine fill, paper text. */
        primary: "bg-ink text-bg hover:bg-pine active:translate-y-px",
        /** Transparent fill, hairline, a mint wash on hover. */
        ghost: "bg-transparent text-ink hover:bg-ink-wash active:translate-y-px",
        /** No border, no press. For anything that must not look pressable. */
        bare: "border-transparent bg-transparent text-dim-2 hover:text-ink",
      },
      size: {
        /** 48px: the one call to action on a screen. */
        default: "h-48 px-32 text-body",
        /** 40px: every other button. */
        sm: "h-40 px-20 text-caption",
        /** 32px: a button inside a row or a chip-sized action. */
        xs: "h-32 px-16 text-caption",
        block: "h-48 w-full px-32 text-body",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** In flight: disabled and aria-busy, but never dimmed, so the label stays readable. */
  busy?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, busy = false, disabled, children, ...props },
    ref
  ) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        aria-busy={busy || undefined}
        // `||`, never `??`. With `disabled ?? busy` a caller passing an
        // explicit `disabled={false}` (which every form here does, to gate on
        // an empty field) short-circuits the nullish check and the busy state
        // never reaches the DOM: leaving the button clickable mid-flight and
        // the double-submit guard resting entirely on the React ref.
        disabled={Boolean(disabled) || busy}
        data-busy={busy ? "" : undefined}
        className={cn(
          buttonVariants({ variant, size }),
          busy && "cursor-progress bg-pine",
          // A genuinely disabled control (not busy) may dim: nothing is being read from it.
          !busy && "disabled:opacity-60",
          className
        )}
        {...props}
      >
        {children}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
