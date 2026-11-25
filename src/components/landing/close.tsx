"use client";

/**
 * THE DOOR
 *
 * Ink. Four discs, one per lane, converge on the wordmark as you arrive, and a magnetic call to action takes you to
 * the sign in. The foot is a designed close with only true things in it: a hairline, then the name, the four lanes
 * as the page's own summary of itself, and the standing disclaimer.
 */

import * as React from "react";
import Link from "next/link";

import { gsap, MOTION_QUERY } from "./gsap-setup";
import { useIsoLayoutEffect, useMagnetic } from "./use-motion";
import { useT } from "@/i18n";
import { LaneDisc } from "./icons";
import { LANE_ORDER, laneVar } from "./data";

const START = [
  { css: "left-[6%] top-[12%]", from: { x: -180, y: -120 } },
  { css: "right-[8%] top-[8%]", from: { x: 200, y: -140 } },
  { css: "left-[14%] bottom-[14%]", from: { x: -220, y: 160 } },
  { css: "right-[10%] bottom-[10%]", from: { x: 190, y: 150 } },
] as const;

export function Close() {
  const { t } = useT();
  const rootRef = React.useRef<HTMLElement>(null);
  const ctaRef = useMagnetic<HTMLSpanElement>(0.45, 26);

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia(root);

    mm.add(MOTION_QUERY, () => {
      const tl = gsap.timeline({
        defaults: { ease: "power4.out" },
        scrollTrigger: { trigger: root, start: "top 78%", once: true },
      });

      tl.from(".l-close-word", { yPercent: 26, opacity: 0, duration: 1.1 }, 0)
        .from(".l-close-cta", { y: 22, opacity: 0, duration: 0.8 }, 0.4)
        .from(".l-close-foot", { opacity: 0, duration: 0.7 }, 0.6);

      // The discs converge on the core as the section is scrubbed into view.
      LANE_ORDER.forEach((id, i) => {
        gsap.from(`.l-close-disc-${id}`, {
          ...START[i].from,
          scale: 0.7,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top bottom", end: "top 30%", scrub: 0.6 },
        });
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="on-ink relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-ink px-22 py-44 text-bg lg:px-44"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {LANE_ORDER.map((id, i) => (
          <LaneDisc
            key={id}
            id={id}
            size="clamp(76px, 12vw, 168px)"
            className={`l-close-disc-${id} absolute ${START[i].css}`}
          />
        ))}
      </div>

      <p className="relative font-num text-meta uppercase tracking-label text-bg">
        § 06: {t("land.close.kicker")}
      </p>

      <div className="relative flex flex-col items-start">
        <h2
          className="l-close-word font-disp uppercase text-bg"
          style={{ fontSize: "clamp(48px, 14.5vw, 224px)", lineHeight: 0.82, letterSpacing: "-0.055em" }}
        >
          {t("app.name")}.
        </h2>
        <p
          className="ink-prose mt-22 max-w-[40ch] font-sans"
          style={{ fontSize: "clamp(16px, 1.35vw, 22px)", lineHeight: 1.45 }}
        >
          {t("land.close.body")}
        </p>

        <span ref={ctaRef} className="l-close-cta mt-32 inline-block">
          <Link
            href="/login"
            data-cursor="ring"
            className="stamp-on-ink inline-flex items-center rounded-pill border-panel border-ink bg-bg px-44 py-18 font-sans text-body font-semibold text-ink"
          >
            {t("land.signin")}
          </Link>
        </span>
      </div>

      <div className="l-close-foot relative">
        <div className="ink-hair border-t-hair" />

        <div className="flex flex-col gap-22 pt-22 md:flex-row md:items-center md:justify-between md:gap-32">
          <div className="flex items-center gap-12">
            <span className="font-num text-micro uppercase tracking-micro text-bg">
              {t("app.name")}
            </span>
          </div>

          <ul className="m-0 flex list-none flex-wrap items-center gap-x-26 gap-y-10 p-0">
            {LANE_ORDER.map((id) => (
              <li key={id} className="flex items-center gap-8">
                <span
                  aria-hidden="true"
                  className="block h-8 w-8 shrink-0 rounded-pill"
                  style={{ background: laneVar(id) }}
                />
                <span className="font-num text-micro uppercase tracking-micro ink-micro">
                  {t(`land.lane.${id}`)}
                </span>
              </li>
            ))}
          </ul>

          <p className="font-num text-micro uppercase tracking-micro ink-micro">
            {t("app.disclaimer_short")} {t("land.close.foot")}
          </p>
        </div>
      </div>

    </section>
  );
}
