"use client";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";

/** A small on/off switch with its label. Off by default wherever it is used for something that sends data out. */
export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <span className="inline-flex items-center gap-10">
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cn("relative h-[22px] w-[38px] flex-none rounded-pill border-hair transition-colors duration-hover ease-out", checked ? "border-pine-2 bg-pine-2" : "border-line bg-ink-wash")}>
        <span aria-hidden className={cn("absolute left-[2px] top-[2px] h-[16px] w-[16px] rounded-pill bg-surface transition-transform duration-hover ease-out", checked && "translate-x-[16px]")} />
      </button>
      <span className="font-sans text-caption font-medium text-ink">{label}</span>
      {hint && <span title={hint} aria-label={hint} role="img" tabIndex={0} className="grid h-[18px] w-[18px] cursor-help place-items-center text-dim-2 hover:text-ink"><Icon name="info" size={14} /></span>}
    </span>
  );
}
