"use client";

/**
 * THE VISIT, DRAWN TO SCALE
 *
 * One visit arrives as a single bar of speech. Four sections take their share of it, and the ribbons between the
 * bar and the vessels are computed from the real counts, so the widths are the section sizes. The section is a
 * claim about proportion, which is why the numbers are derived from the data and never typed.
 *
 * The follow-up section deliberately prints no count here: the payoff section right below opens on the total, and
 * two printings of one number a screen apart read as a duplication bug.
 *
 * Transform, opacity and clip-path only, driven by ScrollTrigger.
 */

import * as React from "react";

import { gsap, MOTION_QUERY } from "./gsap-setup";
import { useIsoLayoutEffect } from "./use-motion";
import { useT } from "@/i18n";
import { SHARES, laneVar, type LaneId } from "./data";

/** viewBox geometry. Fixed units so the ribbons are computed, never drawn. */
const W = 1000;
const H = 640;
const BAR = 54; // the incoming bar's depth
const MID = 310; // where the beziers turn over
const LIP = 462; // the vessels' rim
const VES_H = 152;
const GAP = 16;
const VES_W = (W - GAP * 3) / 4;

type Ribbon = { id: LaneId; d: string; lvlY: number; lvlH: number; x: number; w: number };

const GEOMETRY: Ribbon[] = (() => {
  const out: Ribbon[] = [];
  let x = 0;
  SHARES.forEach((b, i) => {
    const x1 = x + (W * b.share) / 100;
    const bx0 = i * (VES_W + GAP);
    const bx1 = bx0 + VES_W;
    // Level height is proportional to the share, scaled so the largest section
    // nearly fills its vessel: the vessels are equal so the LEVELS carry the
    // comparison a second time, after the ribbon widths have made it once.
    const lvlH = (VES_H - 16) * (b.share / SHARES[0].share);
    out.push({
      id: b.id,
      d: `M${x.toFixed(1)},${BAR} C${x.toFixed(1)},${MID} ${bx0.toFixed(1)},${MID} ${bx0.toFixed(1)},${LIP} L${bx1.toFixed(1)},${LIP} C${bx1.toFixed(1)},${MID} ${x1.toFixed(1)},${MID} ${x1.toFixed(1)},${BAR} Z`,
      lvlY: LIP + VES_H - lvlH - 5,
      lvlH,
      x: bx0,
      w: VES_W,
    });
    x = x1;
  });
  return out;
})();

export function LaneRail() {
  const { t } = useT();
  const rootRef = React.useRef<HTMLElement>(null);

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia(root);

    mm.add(MOTION_QUERY, () => {
      const st = () => ({
        trigger: root,
        start: "top 78%",
        end: "top 22%",
        scrub: 0.5,
      });

      // The pour. An inset wipe travelling down each ribbon, staggered so the
      // four streams leave the bar in order rather than as one slab.
      gsap.from(".l-rib", {
        clipPath: "inset(0 0 100% 0)",
        ease: "none",
        stagger: 0.12,
        scrollTrigger: st(),
      });

      // The levels rise as the streams arrive.
      gsap.from(".l-lvl", {
        scaleY: 0,
        transformOrigin: "bottom",
        ease: "none",
        stagger: 0.12,
        scrollTrigger: { ...st(), start: "top 66%" },
      });

      gsap.from(".l-cap", {
        y: 16,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: 0.07,
        scrollTrigger: { trigger: root, start: "top 55%", once: true },
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="relative flex min-h-[100svh] w-full flex-col justify-center bg-bg px-22 py-44 text-ink lg:px-44"
    >
      <h2
        className="max-w-[17ch] font-disp uppercase"
        style={{ fontSize: "clamp(36px, 6.4vw, 96px)", lineHeight: 0.87, letterSpacing: "-0.05em" }}
      >
        {t("land.rail.title")}
      </h2>
      <p className="mt-18 max-w-[54ch] font-sans text-body text-dim-2 lg:text-[20px] lg:leading-snug">
        {t("land.rail.body")}
      </p>

      {/* The diagram and its captions share ONE measure, derived from the
          viewBox aspect, so every figure sits under its own vessel. */}
      <div
        className="mx-auto mt-26 w-full"
        style={{ maxWidth: `min(100%, calc(40vh * ${W} / ${H}))` }}
      >
        <div className="flex items-baseline justify-between gap-18">
          <span className="font-num text-micro uppercase tracking-micro text-dim-2">
            {t("land.rail.caption")}
          </span>
          <span className="figure text-[clamp(18px,2.2vw,32px)] leading-none">
            {t("land.rail.count", { n: SHARES.length })}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          fill="none"
          aria-hidden="true"
          className="mt-10 block h-auto w-full"
        >
          <rect x="0" y="0" width={W} height={BAR} rx="7" fill="var(--ink)" />

          {GEOMETRY.map((g) => (
            <path key={g.id} className={`l-rib l-rib-${g.id}`} d={g.d} fill={laneVar(g.id)} />
          ))}

          {GEOMETRY.map((g) => (
            <g key={g.id}>
              <rect
                x={g.x}
                y={LIP}
                width={g.w}
                height={VES_H}
                rx="12"
                fill="var(--bg)"
                stroke="var(--ink)"
                strokeWidth="2.5"
              />
              <rect
                className="l-lvl"
                x={g.x + 5}
                y={g.lvlY}
                width={g.w - 10}
                height={g.lvlH}
                rx="8"
                fill={laneVar(g.id)}
              />
            </g>
          ))}
        </svg>

        <div className="mt-14 flex flex-wrap md:flex-nowrap" style={{ gap: `18px ${(GAP / W) * 100}%` }}>
          {SHARES.map((bucket) => (
            <div key={bucket.id} className="l-cap min-w-0 basis-[calc(50%-1%)] border-t-panel border-ink pt-10 md:basis-0 md:grow">
              <p className="flex items-center gap-8 font-num text-micro uppercase tracking-micro">
                <span
                  aria-hidden="true"
                  className="block h-8 w-8 shrink-0 rounded-pill"
                  style={{ background: laneVar(bucket.id) }}
                />
                {t(`land.lane.${bucket.id}`)}
              </p>
              {bucket.id !== "followup" ? (
                <p className="figure mt-6 text-[clamp(16px,1.7vw,26px)] leading-none">
                  {t("land.rail.lines", { n: bucket.lines })}
                </p>
              ) : (
                <p className="mt-6 whitespace-nowrap font-num text-[clamp(11px,1vw,14px)] uppercase leading-none tracking-micro">
                  {t("land.rail.foot")}
                </p>
              )}
              <p className="mt-4 font-num text-micro uppercase tracking-micro text-dim-2">
                {bucket.share.toFixed(1)}%
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
