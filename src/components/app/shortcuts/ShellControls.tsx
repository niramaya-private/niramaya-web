"use client";

import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { KBD_CLASS } from "./Keycaps";
import { useShortcutContext } from "./ShortcutProvider";

/**
 * "Press ? for shortcuts", under the rail's sign-out link.
 *
 * Hidden unless the main pointer can hover and is precise (a mouse or
 * trackpad): on a phone or tablet there is no keyboard to press it on, and a
 * hint about one is noise. It is a real button, so it also opens the overlay
 * for someone who would rather click.
 */
export function ShortcutHint({
  className,
  variant = "line",
}: {
  className?: string;
  /** `line` is the sentence "Press ? for shortcuts"; `pill` is a compact key and word for the rail. */
  variant?: "line" | "pill";
}) {
  const ctx = useShortcutContext();
  const { t } = useT();
  if (!ctx) return null;
  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={ctx.openHelp}
        aria-label={t("shortcuts.title")}
        title={t("shortcuts.title")}
        className={cn(
          "hidden h-[34px] w-[34px] flex-none items-center justify-center rounded-full border-hair border-rule bg-transparent p-0 font-sans text-caption font-semibold text-dim-2",
          "transition-colors duration-hover ease-out hover:border-ink hover:text-ink",
          "[@media(hover:hover)_and_(pointer:fine)]:inline-flex",
          className
        )}
      >
        <kbd className={KBD_CLASS}>?</kbd>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={ctx.openHelp}
      className={cn(
        "hidden items-center gap-6 rounded-xs bg-transparent p-0 font-sans text-caption text-dim-2",
        "transition-colors duration-hover ease-out hover:text-ink",
        "[@media(hover:hover)_and_(pointer:fine)]:inline-flex",
        className
      )}
    >
      {t("shortcuts.hint_before")} <kbd className={KBD_CLASS}>?</kbd> {t("shortcuts.hint_after")}
    </button>
  );
}

/**
 * The palette's way in on a phone, in the top bar beside the menu: without a
 * keyboard, Cmd/Ctrl+K is not something a person can press.
 */
export function OpenPaletteButton({ className }: { className?: string }) {
  const ctx = useShortcutContext();
  const { t } = useT();
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.openPalette}
      aria-haspopup="dialog"
      aria-label={t("palette.open")}
      className={cn(
        "grid h-44 w-44 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink",
        "transition-colors duration-hover ease-out hover:bg-ink-wash",
        className
      )}
    >
      <Icon name="search" size={18} />
    </button>
  );
}
