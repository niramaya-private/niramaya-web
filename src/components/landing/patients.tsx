"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { HeartIcon, PhoneIcon, QrIcon } from "@/components/art/icons";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { IPhone } from "./phone";
import "./phone.css";

/** The patient app: Apple Health vitals, doses, the QR for check in. Shown with sample data. */
export function Patients() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    const q = gsap.utils.selector(root);
    // The picture and the phones move at different speeds while the section passes: depth, transform only.
    const trig = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true };
    gsap.fromTo(q(".nl-pat-main"), { yPercent: 3 }, { yPercent: -3, ease: "none", scrollTrigger: trig });
    // The Taken button ticks once when the phone comes into view.
    const tick = q(".nl-pat-main .nl-ip-btn-fill svg");
    gsap.set(tick, { scale: 0.3, opacity: 0 });
    ScrollTrigger.create({ trigger: q(".nl-pat-main")[0], start: "top 75%", once: true, onEnter: () => gsap.to(tick, { scale: 1, opacity: 1, duration: 0.35, delay: 0.5, ease: "nmOut" }) });
    gsap.fromTo(q(".nl-pat-photo img"), { yPercent: -3, scale: 1.08 }, { yPercent: 3, scale: 1.08, ease: "none", scrollTrigger: trig });
  });

  const points = [
    [HeartIcon, "p1"],
    [PhoneIcon, "p2"],
    [QrIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="patients" className="nl-pat">
      <div className="nl-container nl-pat-grid">
        <div className="nl-pat-copy">
          <h2 className="nl-serif nl-h2" data-rise>
            {t("site.pat.title")}
          </h2>
          <p className="nl-lead" data-rise>{t("site.pat.sub")}</p>
          <ul className="nl-points nl-points-light">
            {points.map(([Icon, k]) => (
              <li key={k} data-rise>
                <span className="nl-points-ic">
                  <Icon size={20} />
                </span>
                <div>
                  <b>{t(`site.pat.${k}.t`)}</b>
                  <p>{t(`site.pat.${k}.d`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="nl-pat-vis">
          <div className="nl-pat-stage">
            <div className="nl-pat-photo nl-photo">
              <Art name="patient-phone" width={1000} height={1250} position="50% 30%" alt={t("site.art.patient")} />
            </div>
            <div className="nl-pat-back" aria-hidden>
              <IPhone screen="share" />
            </div>
            <div className="nl-pat-main">
              <IPhone screen="today" />
            </div>
          </div>
          <p className="nl-pat-note">{t("site.app.sample")}</p>
        </div>
      </div>
    </section>
  );
}
