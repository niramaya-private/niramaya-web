"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { StateChip } from "./mocks";
import { HeartIcon, KeyIcon, LogIcon, PenIcon, PhoneIcon, PillIcon, QrIcon, ShieldIcon, MicIcon, StethoscopeIcon } from "@/components/art/icons";

const ITEMS = [
  [QrIcon, "site.trust.m1"],
  [MicIcon, "site.trust.m2"],
  [PenIcon, "site.trust.m3"],
  [PillIcon, "site.trust.m4"],
  [ShieldIcon, "site.trust.m5"],
  [StethoscopeIcon, "site.trust.m6"],
  [PhoneIcon, "site.trust.m7"],
  [HeartIcon, "site.trust.m8"],
  [KeyIcon, "site.trust.m9"],
  [LogIcon, "site.trust.m10"],
] as const;

const STATS = [
  { n: 40, key: "site.trust.s1" },
  { n: 0, key: "site.trust.s2" },
  { n: 30, key: "site.trust.s3", unit: "site.trust.min" },
  { n: 3, key: "site.trust.s4" },
] as const;

/** What the product does in words, then four figures that are true of the build, then the three honest states. */
export function Trust() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    gsap.utils.toArray<HTMLElement>("[data-count]", root.current).forEach((el) => {
      const end = Number(el.dataset.count);
      if (!end) return;
      const o = { v: 0 };
      el.textContent = "0";
      ScrollTrigger.create({
        trigger: el,
        start: "top 90%",
        once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 1.4, ease: "power3.out", onUpdate: () => (el.textContent = String(Math.round(o.v))) }),
      });
    });
  });

  return (
    <section ref={root} className="nl-trust">
      <div className="nl-marquee" aria-label={t("site.trust.label")}>
        <div className="nl-marquee-track">
          {[0, 1].map((k) =>
            ITEMS.map(([Icon, key]) => (
              <span key={`${k}${key}`} aria-hidden={k === 1}>
                <Icon size={18} /> {t(key)}
              </span>
            )),
          )}
        </div>
      </div>

      <div className="nl-container nl-trust-body">
        <h2 className="nl-serif nl-h2" data-rise>
          {t("site.trust.title")}
        </h2>
        <dl className="nl-stats">
          {STATS.map((s) => (
            <div key={s.key} data-rise>
              <dt>
                <b className="nl-num nl-num-xl" data-count={s.n}>{s.n}</b>
                {"unit" in s && <span>{t(s.unit)}</span>}
              </dt>
              <dd>{t(s.key)}</dd>
            </div>
          ))}
        </dl>
        <div className="nl-states" data-rise>
          <p>{t("site.trust.states")}</p>
          <div>
            <StateChip kind="draft" label={t("site.mock.draft")} />
            <StateChip kind="ok" label={t("site.mock.confirmed")} />
            <StateChip kind="unknown" label={t("site.mock.unknown")} />
          </div>
        </div>
      </div>
    </section>
  );
}
