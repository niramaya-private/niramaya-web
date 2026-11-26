"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { KeyIcon, LogIcon, ShieldIcon } from "@/components/art/icons";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";

/** Privacy and consent: no consent, no read; emergency access with a reason; every read is written down. */
export function Privacy() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    const img = root.current?.querySelector(".nl-priv-photo img");
    if (img) gsap.fromTo(img, { yPercent: -3, scale: 1.08 }, { yPercent: 3, scale: 1.08, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
    ScrollTrigger.refresh();
  });

  const cols = [
    [ShieldIcon, "p1"],
    [KeyIcon, "p2"],
    [LogIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="privacy" className="nl-priv">
      <div className="nl-container">
        <div className="nl-priv-banner">
          <div className="nl-priv-over nl-dark">
            <h2 className="nl-serif nl-h2" data-rise>
              {t("site.priv.title")}
            </h2>
            <p className="nl-lead" data-rise>{t("site.priv.sub")}</p>
          </div>
          <div className="nl-priv-photo nl-photo">
            <Art name="privacy-corridor" width={1600} height={900} position="38% 40%" alt={t("site.art.privacy")} />
          </div>
        </div>
        <ul className="nl-priv-cols">
          {cols.map(([Icon, k]) => (
            <li key={k} data-rise>
              <span className="nl-points-ic">
                <Icon size={22} />
              </span>
              <b>{t(`site.priv.${k}.t`)}</b>
              <p>{t(`site.priv.${k}.d`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
