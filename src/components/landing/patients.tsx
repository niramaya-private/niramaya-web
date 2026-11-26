"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { HeartIcon, PhoneIcon, QrIcon } from "@/components/art/icons";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { PhoneScreen } from "./mocks";

/** The patient app: Apple Health vitals, doses, the QR for check in. Shown with sample data. */
export function Patients() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    const q = gsap.utils.selector(root);
    const phone = q(".nl-phone-wrap")[0];
    const photo = q(".nl-pat-photo img")[0];
    // The picture and the phone move at different speeds while the section passes: depth, not decoration for its own sake.
    gsap.fromTo(phone, { yPercent: 6 }, { yPercent: -6, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
    gsap.fromTo(photo, { yPercent: -4, scale: 1.08 }, { yPercent: 4, scale: 1.08, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
    const hr = q("[data-count]")[0] as HTMLElement | undefined;
    if (hr) {
      const o = { v: 0 };
      ScrollTrigger.create({
        trigger: phone,
        start: "top 80%",
        once: true,
        onEnter: () => gsap.to(o, { v: Number(hr.dataset.count), duration: 1.2, ease: "power3.out", onUpdate: () => (hr.textContent = String(Math.round(o.v))) }),
      });
    }
  });

  const points = [
    [HeartIcon, "p1"],
    [PhoneIcon, "p2"],
    [QrIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="patients" className="nl-pat">
      <div className="nl-wrap nl-pat-grid">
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
          <div className="nl-pat-photo">
            <Art name="patient-phone" width={1000} height={1250} alt={t("site.art.patient")} />
          </div>
          <div className="nl-phone-wrap">
            <PhoneScreen />
          </div>
        </div>
      </div>
    </section>
  );
}
