"use client";

import * as React from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { Mark } from "@/components/art/mark";
import { CloseIcon, MenuIcon } from "@/components/art/icons";
import { LangSwitch } from "./lang-switch";

const LINKS = [
  { id: "flow", key: "site.nav.flow" },
  { id: "safety", key: "site.nav.safety" },
  { id: "assistant", key: "site.nav.assistant" },
  { id: "patients", key: "site.nav.patients" },
  { id: "privacy", key: "site.nav.privacy" },
] as const;

/** Floating pill navigation. Logo, section links, Sign in, and the language switch at the far right. */
export function Nav() {
  const { t } = useT();
  const [open, setOpen] = React.useState(false);
  const [stuck, setStuck] = React.useState(false);

  React.useEffect(() => {
    const on = () => setStuck(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`nl-nav ${stuck ? "is-stuck" : ""}`}>
      <nav className="nl-nav-pill" aria-label={t("site.nav.label")}>
        <Link href="/" className="nl-brand" aria-label={t("site.nav.home")}>
          <Mark size={30} />
          <span className="nl-serif">{t("site.brand")}</span>
        </Link>
        <ul className="nl-nav-links">
          {LINKS.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`}>{t(l.key)}</a>
            </li>
          ))}
        </ul>
        <div className="nl-nav-end">
          <Link href="/login" className="nl-btn nl-btn-dark nl-btn-sm nl-nav-signin">
            {t("site.nav.signin")}
          </Link>
          <LangSwitch />
          <button type="button" className="nl-nav-burger" aria-expanded={open} aria-controls="nl-menu" aria-label={open ? t("site.nav.close") : t("site.nav.menu")} onClick={() => setOpen((v) => !v)}>
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </nav>
      {open && (
        <div id="nl-menu" className="nl-menu">
          <ul>
            {LINKS.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`} onClick={() => setOpen(false)}>
                  {t(l.key)}
                </a>
              </li>
            ))}
          </ul>
          <Link href="/login" className="nl-btn nl-btn-dark nl-btn-block" onClick={() => setOpen(false)}>
            {t("site.nav.signin")}
          </Link>
        </div>
      )}
    </header>
  );
}
