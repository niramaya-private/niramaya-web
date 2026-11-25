"use client";

/**
 * THE PAYOFF
 *
 * Full-bleed pink. The figure is how many lines of the visit were heard, set at poster scale, scrambled and then
 * counted up once. Underneath it the one promise the product makes: all of them are Draft until a clinician
 * confirms them. Solid ink type, not outlined: a hairline outline at this size draws the skeleton of the
 * typeface rather than the typeface.
 *
 * The figure is illustrative: nobody's chart, nobody will act on it, so counting it up shows nobody a wrong value.
 */

import * as React from "react";

import { gsap, MOTION_QUERY } from "./gsap-setup";
import { useIsoLayoutEffect } from "./use-motion";
import { useT } from "@/i18n";
import { DRAFT_LINES, formatLines } from "./data";

export function DraftPayoff() {
  const { t } = useT();
  const rootRef = React.useRef<HTMLElement>(null);
  const figureRef = React.useRef<HTMLParagraphElement>(null);

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    const figure = figureRef.current;
    if (!root || !figure) return;

    const mm = gsap.matchMedia(root);

    mm.add(MOTION_QUERY, () => {
      const counter = { v: 0 };

      const tl = gsap.timeline({
        scrollTrigger: { trigger: root, start: "top 62%", once: true },
      });

      tl.from(".l-pay-title", { yPercent: 22, opacity: 0, duration: 1.1, ease: "power4.out" }, 0)
        .to(
          figure,
          {
            duration: 0.62,
            ease: "none",
            scrambleText: { text: formatLines(DRAFT_LINES), chars: "0123456789", speed: 0.62, revealDelay: 0 },
          },
          0.15,
        )
        .to(
          counter,
          {
            v: DRAFT_LINES,
            duration: 1.35,
            ease: "power3.out",
            onUpdate: () => {
              figure.textContent = formatLines(counter.v);
            },
            onComplete: () => {
              figure.textContent = formatLines(DRAFT_LINES);
            },
          },
          0.8,
        )
        .from(".l-pay-body", { y: 22, opacity: 0, duration: 0.9, ease: "power4.out" }, 0.5);

      return () => {
        figure.textContent = formatLines(DRAFT_LINES);
      };
    });

    return () => mm.revert();
  }, []);

  // `min-h` is a full viewport only from lg up. On a phone this section's
  // content is roughly a third of 100svh, so a full-viewport floor plus
  // `justify-center` pushed a quarter-screen of empty pink between the rail's
  // last room and this kicker: dead space, not composure. 62svh keeps the
  // section reading as a full-bleed band while closing that seam.
  return (
    <section
      ref={rootRef}
      className="relative flex min-h-[62svh] w-full flex-col justify-center overflow-hidden px-22 py-64 text-ink lg:min-h-[100svh] lg:px-44"
      style={{ background: "var(--bucket-guiltfree)" }}
    >
      <p className="font-num text-meta uppercase tracking-label">§ 03: {t("land.payoff.kicker")}</p>

      <h2
        className="l-pay-title mt-14 font-disp uppercase"
        style={{
          fontSize: "clamp(30px, 7.5vw, 104px)",
          lineHeight: 0.86,
          letterSpacing: "-0.05em",
        }}
      >
        {t("land.payoff.title")}
      </h2>

      <p
        ref={figureRef}
        className="l-figure figure mt-8 leading-[0.82] tabular-nums"
        style={{ fontSize: "clamp(64px, 22vw, 340px)", letterSpacing: "-0.045em" }}
      >
        {formatLines(DRAFT_LINES)}
      </p>

      <p
        className="l-pay-body mt-26 max-w-[44ch] font-sans"
        style={{ fontSize: "clamp(16px, 1.35vw, 22px)", lineHeight: 1.45 }}
      >
        {t("land.payoff.body")}
      </p>
    </section>
  );
}
