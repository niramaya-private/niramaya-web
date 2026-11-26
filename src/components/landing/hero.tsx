"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { ArrowIcon, HeartIcon } from "@/components/art/icons";
import { gsap } from "./gsap-setup";
import { useMotion } from "./use-gsap";

/**
 * The first screen: one photograph under a dark pine grade, a headline, a line, one action. The form is a plain GET
 * to /login, so it works without JavaScript and never sends a code by itself: the login page only prefills the field.
 * One entrance on mount; changing the language does not replay it because the effect runs once.
 */
export function Hero() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    const q = gsap.utils.selector(root);
    gsap.timeline({ defaults: { ease: "nmOut" } })
      .from(q("[data-in]"), { opacity: 0, y: 14, duration: 0.6, stagger: 0.08 }, 0.15)
      .from(q("[data-h]"), { opacity: 0, y: 20, duration: 0.8, stagger: 0.1 }, 0.1);
  });

  return (
    <section ref={root} className="nl-hero nl-dark">
      <div className="nl-hero-photo">
        <Art name="hero-doctor" width={1200} height={900} eager position="36% 18%" alt={t("site.art.hero")} />
      </div>
      <div className="nl-hero-body">
        <p className="nl-hero-pill" data-in>
          <HeartIcon size={15} />
          {t("site.hero.kicker")}
        </p>
        <h1 className="nl-serif">
          <span data-h>{t("site.hero.title_a")}</span>
          <em data-h>{t("site.hero.title_b")}</em>
        </h1>
        <p className="nl-hero-sub" data-in>{t("site.hero.sub")}</p>
        <form className="nl-hero-form" action="/login" method="get" data-in>
          <label className="sr-only" htmlFor="hero-email">{t("site.hero.email_label")}</label>
          <input id="hero-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={t("site.hero.email")} />
          <button type="submit" className="nl-btn nl-btn-mint">
            {t("site.hero.cta")} <ArrowIcon size={18} />
          </button>
        </form>
        <a href="#flow" className="nl-hero-link" data-in>{t("site.hero.cta2")}</a>
      </div>
    </section>
  );
}
