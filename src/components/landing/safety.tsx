"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { AlertIcon, BookIcon, ShieldIcon } from "@/components/art/icons";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { SafetyCard } from "./mocks";

/** The safety check: what a Stop looks like, where it comes from, and the line for what was not checked. */
export function Safety() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    const q = gsap.utils.selector(root);
    const rows = q("[data-find]");
    gsap.set(rows, { opacity: 0, x: -16 });
    gsap.set(q(".nl-safety"), { clipPath: "inset(0 0 100% 0 round 20px)" });
    ScrollTrigger.create({
      trigger: q(".nl-safety")[0],
      start: "top 78%",
      once: true,
      onEnter: () => {
        const tl = gsap.timeline({ defaults: { ease: "nmOut" } });
        tl.to(q(".nl-safety"), { clipPath: "inset(0 0 0% 0 round 20px)", duration: 0.7, ease: "nmInOut" })
          .to(rows, { opacity: 1, x: 0, duration: 0.5, stagger: { each: 0.16, ease: "power2.in" } }, 0.3)
          .fromTo(q(".nl-find-stop"), { outlineColor: "rgba(201,50,50,0)" }, { outlineColor: "rgba(201,50,50,.7)", duration: 0.5, yoyo: true, repeat: 1 }, 0.7);
      },
    });
  });

  const points = [
    [AlertIcon, "p1"],
    [BookIcon, "p2"],
    [ShieldIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="safety" className="nl-safety-sec nl-dark">
      <div className="nl-container nl-safety-grid">
        <div className="nl-safety-copy">
          <h2 className="nl-serif nl-h2" data-rise>
            {t("site.safety.title")}
          </h2>
          <p className="nl-lead" data-rise>{t("site.safety.sub")}</p>
          <ul className="nl-points">
            {points.map(([Icon, k]) => (
              <li key={k} data-rise>
                <span className="nl-points-ic">
                  <Icon size={20} />
                </span>
                <div>
                  <b>{t(`site.safety.${k}.t`)}</b>
                  <p>{t(`site.safety.${k}.d`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="nl-safety-vis">
          <SafetyCard />
        </div>
      </div>
    </section>
  );
}
