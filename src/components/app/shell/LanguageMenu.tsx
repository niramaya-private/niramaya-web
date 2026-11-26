"use client";
import { useEffect, useRef, useState } from "react";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { OverlayPortal, OVERLAY_Z } from "@/components/app/overlay";

/** The app's language: a globe with the current code in the sidebar footer, opening a small menu above it. */
export function LanguageMenu() {
  const { t, lang, setLang } = useT();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const show = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setAt({ left: r.left, bottom: window.innerHeight - r.top + 8 });
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button ref={btn} type="button" onClick={() => (open ? setOpen(false) : show())} aria-haspopup="menu" aria-expanded={open} aria-label={t("nav.language")} title={t("nav.language")}
        className="tap inline-flex h-[34px] flex-none items-center gap-4 rounded-pill border-hair border-rule bg-transparent px-10 font-sans text-caption font-semibold uppercase text-ink transition-colors duration-hover ease-out hover:bg-rail-wash">
        <Icon name="globe" size={14} />{lang}
      </button>
      {open && at && (
        <OverlayPortal>
          <div className={cn("fixed inset-0", OVERLAY_Z.palettePanel)} onClick={() => setOpen(false)} />
          <ul role="menu" style={{ left: at.left, bottom: at.bottom }} className={cn("fixed m-0 min-w-[160px] list-none rounded-[16px] border-hair border-rule bg-surface p-6 shadow-[0_18px_40px_-20px_rgb(4_33_29/0.4)]", OVERLAY_Z.palettePanel, "menu-in")}>
            {(Object.entries(LANGUAGES) as [Lang, string][]).map(([k, v]) => (
              <li key={k} role="none">
                <button type="button" role="menuitemradio" aria-checked={lang === k} onClick={() => { setLang(k); setOpen(false); }}
                  className={cn("flex w-full items-center justify-between gap-12 rounded-[12px] bg-transparent px-12 py-8 text-left font-sans text-body-s text-ink transition-colors duration-hover ease-out hover:bg-ink-wash", lang === k && "font-semibold")}>
                  {v}{lang === k && <Icon name="check" size={14} className="text-pine-2" />}
                </button>
              </li>))}
          </ul>
        </OverlayPortal>)}
    </>
  );
}
