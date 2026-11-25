"use client";

import * as React from "react";
import gsap from "gsap";

import { useT } from "@/i18n";
import { LANE_GLYPHS } from "@/components/landing/icons";
import { laneVar } from "@/components/landing/data";

/**
 * Login hero
 *
 * Four lane orbs orbiting the Nirmaya mascot, joined by the dotted connector stroke. This is the one big
 * illustrative moment in the product; everywhere past the login door the system is disciplined.
 *
 * MOTION, all locked:
 *
 *  - The entrance plays ONCE per mount and never loops. A looping hero reads as a spinner.
 *
 *  - The stage gesture: on identifier to code, the four connectors advance their dash pattern by exactly one
 *    10-unit cycle (dasharray `4 6`) over 320ms. Because the pattern is periodic, the final frame is pixel
 *    identical to the first, so the gesture can be skipped under reduced motion, with JS disabled, or on a slow
 *    paint, at zero cost. It can never become a dependency.
 *
 *  - STATIC FALLBACK IS MANDATORY. Nothing here is hidden in markup. The SVG renders complete and correct with
 *    JavaScript off; GSAP only sets the pre-entrance state at runtime, inside the effect.
 */

const ORBS = [
  { id: "followup", cx: 96, cy: 84 },
  { id: "medicines", cx: 330, cy: 96 },
  { id: "complaint", cx: 336, cy: 288 },
  { id: "risks", cx: 86, cy: 280 },
] as const;

/** Core-edge to orb-edge, so the dots never tuck under a circle. */
const LINKS = [
  "M163 146 L118 104",
  "M260 151 L306 115",
  "M261 229 L312 270",
  "M158 228 L110 262",
] as const;

export function HeroConstellation({ stage }: { stage: "identifier" | "code" }) {
  const { t } = useT();
  const root = React.useRef<SVGSVGElement>(null);
  const played = React.useRef(false);
  const prevStage = React.useRef(stage);

  // Entrance, once, on mount.
  React.useEffect(() => {
    const el = root.current;
    if (!el || played.current) return;
    played.current = true;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
        tl.from(".hc-core", { scale: 0.88, opacity: 0, duration: 0.42, transformOrigin: "210px 190px" })
          .from(".hc-orb", { scale: 0.7, opacity: 0, duration: 0.38, stagger: 0.055, transformOrigin: "center" }, "-=0.22")
          .from(".hc-link", { opacity: 0, duration: 0.3, stagger: 0.05 }, "-=0.34");
        return () => tl.kill();
      });
      return () => mm.revert();
    }, el);

    return () => ctx.revert();
  }, []);

  // Stage gesture: one dash cycle, end frame === start frame.
  React.useEffect(() => {
    if (prevStage.current === stage) return;
    prevStage.current = stage;

    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hc-link",
        { strokeDashoffset: 0 },
        { strokeDashoffset: -10, duration: 0.32, ease: "power4.inOut", overwrite: "auto" },
      );
    }, el);

    return () => ctx.revert();
  }, [stage]);

  return (
    <svg
      ref={root}
      viewBox="0 0 420 380"
      className="w-full h-auto max-w-[420px]"
      fill="none"
      role="img"
      aria-labelledby="hero-title hero-desc"
    >
      <title id="hero-title">{t("app.name")}</title>
      <desc id="hero-desc">{t("login.hero_desc")}</desc>

      {/* Connectors. This exact stroke is reused as the tether elsewhere in the
          product: the mark for "a connection did this, not you." */}
      <g stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="4 6" strokeLinecap="round">
        {LINKS.map((d) => (
          <path key={d} className="hc-link" d={d} />
        ))}
      </g>

      <g className="hc-core">
        <circle cx="210" cy="190" r="64" fill="var(--bg)" stroke="var(--ink)" strokeWidth="4.5" />
        <image href="/nirmaya/nirmaya-idle.svg" x="162" y="142" width="96" height="96" />
      </g>

      <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {ORBS.map((o) => (
          <g key={o.id} className="hc-orb">
            <title>{t(`land.lane.${o.id}`)}</title>
            <circle cx={o.cx} cy={o.cy} r="30" fill={laneVar(o.id)} stroke="var(--ink)" strokeWidth="4" />
            <g transform={`translate(${o.cx - 12} ${o.cy - 12})`}>{LANE_GLYPHS[o.id]}</g>
          </g>
        ))}
      </g>
    </svg>
  );
}
