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

/** A slim sticky bar on the page container: logo, section links, then the language switch and Sign in at the right. */
export function Nav() {
  const { t } = useT();
  const [open, setOpen] = React.useState(false);
  const [light, setLight] = React.useState(false);

  // Dark glass over the hero photo, light once the page scrolls past it.
  React.useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const hero = document.querySelector<HTMLElement>(".nl-hero");
        setLight(window.scrollY > (hero?.offsetHeight ?? 600) - 90);
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`nl-nav ${light ? "is-light" : ""}`}>
      <nav className="nl-nav-bar" aria-label={t("site.nav.label")}>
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
          <Link href="/login" className={`nl-btn nl-btn-sm nl-nav-signin ${light ? "nl-btn-dark" : "nl-btn-line"}`}>
            {t("site.nav.signin")}
          </Link>
          <LangSwitch dark={!light} />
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
