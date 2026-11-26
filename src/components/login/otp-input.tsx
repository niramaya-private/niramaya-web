"use client";

import * as React from "react";

/**
 * Six digit code entry: ONE real input drawn as six slots, so paste, OS autofill from the email and screen readers
 * all work. The input is transparent over the slots and stays focusable and labelled. No maxLength on purpose: it would
 * clip "123 456" before the separators are stripped.
 */
export interface OtpInputProps {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  describedBy?: string;
}

export function OtpInput({ value, onChange, onComplete, disabled, invalid, id = "login-code", describedBy }: OtpInputProps) {
  const input = React.useRef<HTMLInputElement>(null);
  // A failed try disables the field while it is checked; give focus back so the next try can be typed at once.
  React.useEffect(() => {
    if (!disabled) input.current?.focus();
  }, [disabled]);

  function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.value.replace(/\D/g, "").slice(0, 6);
    onChange(next);
    if (next.length === 6) onComplete?.(next);
  }
  return (
    <div className="nl-otp">
      <input
        ref={input}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        value={value}
        onChange={handle}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoFocus
      />
      <div aria-hidden className="nl-otp-slots">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${invalid ? "is-bad" : ""} ${!disabled && i === Math.min(value.length, 5) ? "is-active" : ""} ${disabled ? "is-off" : ""}`}>
            {value[i] ?? ""}
          </div>
        ))}
      </div>
    </div>
  );
}
