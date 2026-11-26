"use client";

import * as React from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { Mark } from "@/components/art/mark";
import { PillPattern } from "@/components/art/pattern";
import { ArrowIcon } from "@/components/art/icons";
import { useMotion, rise } from "./use-gsap";

/** The last call to action and the footer, with the disclaimer in plain sight. */
export function Closing() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);
  useMotion(root, () => rise(root.current as HTMLElement));

  return (
    <>
      <section ref={root} className="nl-cta nl-dark">
        <PillPattern className="nl-cta-pattern" />
        <div className="nl-container nl-cta-grid">
          <div className="nl-cta-copy">
            <h2 className="nl-serif nl-h2" data-rise>
              {t("site.cta.title")}
            </h2>
            <p className="nl-lead" data-rise>{t("site.cta.sub")}</p>
            <Link href="/login" className="nl-btn nl-btn-mint" data-rise>
              {t("site.hero.cta")} <ArrowIcon size={18} />
            </Link>
          </div>
          <div className="nl-cta-art nl-photo">
            <Art name="cta-team" width={1600} height={900} position="35% 40%" alt={t("site.art.team")} />
          </div>
        </div>
      </section>

      <footer className="nl-foot nl-dark">
        <div className="nl-container">
          <div className="nl-foot-top">
            <div className="nl-foot-brand">
              <Mark size={36} />
              <p>{t("site.foot.tag")}</p>
            </div>
            <nav aria-label={t("site.foot.nav")}>
              <b>{t("site.foot.product")}</b>
              <a href="#flow">{t("site.nav.flow")}</a>
              <a href="#safety">{t("site.nav.safety")}</a>
              <a href="#assistant">{t("site.nav.assistant")}</a>
              <a href="#patients">{t("site.nav.patients")}</a>
              <a href="#privacy">{t("site.nav.privacy")}</a>
            </nav>
            <nav aria-label={t("site.foot.access")}>
              <b>{t("site.foot.access")}</b>
              <Link href="/login">{t("site.nav.signin")}</Link>
              <span>{t("site.foot.staff")}</span>
            </nav>
          </div>
          <p className="nl-foot-disclaimer">{t("site.foot.disclaimer")}</p>
          <div className="nl-foot-word nl-serif" aria-hidden>
            {t("site.brand")}
          </div>
          <p className="nl-foot-copy">{t("site.foot.copy")}</p>
        </div>
      </footer>
    </>
  );
}
