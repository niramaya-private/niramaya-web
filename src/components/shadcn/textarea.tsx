"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };

/** The multi-line sibling of `Input`: same 1.5px ink outline, a panel radius instead of a pill. */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, invalid, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      "w-full resize-y bg-transparent text-ink font-sans text-input",
      "border-panel border-ink rounded-panel px-22 py-14",
      "placeholder:text-dim",
      "transition-[border-color] duration-hover ease-out",
      "focus-visible:outline-focus focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px]",
      "disabled:opacity-[.55] disabled:cursor-default",
      invalid && "border-alert",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export { Textarea };
