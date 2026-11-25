"use client";

/**
 * Hero: THE BOARD
 *
 * A departure board for a consult. The whole viewport is a grid of mono cells flickering through the things said in
 * a room (a complaint, an allergy, a dose), the wordmark sits on top of it, and under the wordmark is the one word
 * the product is built around: Draft.
 *
 * WHY THE BOARD IS NOT DECORATION. Every glyph in the grid is a character of a line a patient or a doctor said.
 * The colour accents land on the first letter of a phrase, never at random. It reads as ambient texture at a
 * glance and survives being looked at closely.
 *
 * THE VIGNETTE, AND WHY IT IS NOT A SHADOW. The shadow policy bans blur everywhere except the stamp, so the
 * wordmark does NOT get a `text-shadow` glow. Instead an ink radial sits between the board and the plate: a ground
 * for the type to stand on, drawn as a background layer. Cream on that ground measures the full 16.08:1.
 *
 * ONE AUTHORED MOMENT. The board's flicker is ambient and continuous; the scramble-and-settle of the word is the
 * authored beat, once, then it holds.
 *
 * FOCUS. The global ring is `--focus` on cream. On ink it measures 1.37:1, so `.on-ink` re-points it at cream.
 * The stamp is drawn in the pink instead of ink, because an ink shadow on an ink ground is nothing.
 *
 * DEGRADATION. The board's characters are in the markup, so with JavaScript off the grid renders in full and
 * simply holds still. Under reduced motion the flicker is never created and the word is already itself.
 */

import * as React from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { gsap, SplitText, ScrambleTextPlugin, MOTION_QUERY } from "./gsap-setup";
import { useIsoLayoutEffect, useMagnetic } from "./use-motion";
import { BOARD_CELLS, BOARD_GLYPHS, LANE_ORDER, laneVar } from "./data";

void ScrambleTextPlugin;

export function Hero() {
  const { t } = useT();
  const rootRef = React.useRef<HTMLElement>(null);
  const wordRef = React.useRef<HTMLHeadingElement>(null);
  const figureRef = React.useRef<HTMLParagraphElement>(null);
  const ctaRef = useMagnetic<HTMLSpanElement>(0.42, 22);
  const draftWord = t("land.hero.figure");

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    const word = wordRef.current;
    const figure = figureRef.current;
    if (!root || !word || !figure) return;

    const mm = gsap.matchMedia(root);

    mm.add(MOTION_QUERY, () => {
      const split = SplitText.create(word, { type: "chars", mask: "chars", aria: "auto" });

      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
      tl.from(split.chars, { yPercent: 118, duration: 1.05, stagger: 0.04 }, 0)
        .from(".l-hero-cta", { y: 18, opacity: 0, duration: 0.7 }, 0.3)
        .from(".l-hero-say", { y: 22, opacity: 0, duration: 0.8 }, 0.5)
        .from(".l-hero-legend", { opacity: 0, duration: 0.7 }, 0.7)
        // The authored beat: the letters arrive as noise and resolve, which is what the product does to speech.
        .to(
          figure,
          { duration: 0.9, ease: "none", scrambleText: { text: draftWord, chars: "upperCase", speed: 0.7, revealDelay: 0.15 } },
          0.35,
        );

      // ── the board flicker ──────────────────────────────────────────
      // Ambient, not choreographed. Cells are collected ONCE: re-querying hundreds of nodes on every tick quietly
      // costs a frame. NO TWEEN PER CELL: a flip is two property writes with the fade owned by a CSS transition,
      // so it costs almost nothing. Eighteen scattered cells plus a contiguous run every 110ms; the run is what
      // makes it read as a mechanical board rather than random noise.
      const cells = gsap.utils.toArray<HTMLElement>(".l-cell", root);
      const flick = gsap.utils.random(0, cells.length - 1, 1, true);
      const glyph = gsap.utils.random(BOARD_GLYPHS.split(""), true);

      const RUN = 9;
      const previous: HTMLElement[] = [];

      const light = (cell: HTMLElement | undefined) => {
        if (!cell) return;
        cell.textContent = glyph() as string;
        cell.style.opacity = "0.95";
        previous.push(cell);
      };

      const tick = () => {
        for (const cell of previous) cell.style.opacity = "";
        previous.length = 0;

        for (let i = 0; i < 18; i += 1) light(cells[flick() as number]);

        const start = flick() as number;
        for (let i = 0; i < RUN; i += 1) light(cells[start + i]);
      };

      // A repeating TIMELINE, not `gsap.delayedCall(...).repeat(-1)`: a delayedCall is a zero-duration tween, so
      // `repeat` replays that zero duration, the callback fires once and the board sits frozen forever.
      const loop = gsap.timeline({ repeat: -1 });
      loop.call(tick).to({}, { duration: 0.11 });

      return () => {
        split.revert();
        loop.kill();
      };
    });

    return () => mm.revert();
  }, [draftWord]);

  return (
    <section ref={rootRef} className="on-ink relative flex min-h-[100svh] w-full flex-col overflow-hidden bg-ink text-bg">
      {/* ── the board ─────────────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className="l-board pointer-events-none absolute inset-0 z-0 grid content-start gap-4 p-22 pt-96"
        style={{ gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gridAutoRows: "54px" }}
      >
        {BOARD_CELLS.map((cell, i) => (
          <span
            key={i}
            className="l-cell grid select-none place-items-center rounded-xs font-num text-[15px]"
            style={{ background: "var(--board-cell)", color: cell.lane ? laneVar(cell.lane) : "var(--on-ink-micro)" }}
          >
            {cell.ch}
          </span>
        ))}
      </div>

      {/* The ground the plate stands on: a background layer, not a shadow. */}
      <div aria-hidden="true" className="l-vignette pointer-events-none absolute inset-0 z-10" />

      {/* ── chrome ────────────────────────────────────────────────────── */}
      <header className="relative z-30 flex items-center justify-end px-22 py-22 lg:px-44">
        <span ref={ctaRef} className="l-hero-cta inline-block shrink-0">
          <Link
            href="/login"
            data-cursor="ring"
            className="stamp-on-ink inline-flex items-center whitespace-nowrap rounded-pill border-panel border-ink bg-bg px-26 py-10 font-sans text-body-s font-semibold text-ink"
          >
            {t("land.signin")}
          </Link>
        </span>
      </header>

      {/* ── the plate ─────────────────────────────────────────────────── */}
      <div className="relative z-20 flex flex-1 flex-col items-center justify-center px-22 text-center lg:px-44">
        <h1
          ref={wordRef}
          className="l-hero-line font-disp uppercase text-bg"
          style={{ fontSize: "clamp(48px, 11.2vw, 168px)", lineHeight: 0.82, letterSpacing: "-0.055em", paddingBottom: "0.06em" }}
        >
          {t("app.name")}.
        </h1>

        <p
          className="l-hero-figure figure mt-8 leading-none"
          style={{ fontSize: "clamp(30px, 5.5vw, 74px)", letterSpacing: "-0.03em", color: "var(--bucket-guiltfree)" }}
        >
          <span ref={figureRef}>{draftWord}</span>
          <span className="ml-[0.3em] font-sans text-[0.42em] font-medium text-bg">{t("land.hero.figure_note")}</span>
        </p>

        <p className="l-hero-say ink-prose mx-auto mt-26 max-w-[46ch] font-sans" style={{ fontSize: "clamp(16px, 1.45vw, 21px)", lineHeight: 1.45 }}>
          {t("land.hero.say")}
        </p>
      </div>

      {/* ── the four, named ───────────────────────────────────────────── */}
      <div className="l-hero-legend l-legend-ground relative z-20 flex flex-wrap items-center justify-center gap-x-32 gap-y-12 px-22 pb-44 pt-44 lg:px-44">
        {LANE_ORDER.map((id) => (
          <span key={id} className="flex items-center gap-10">
            <span aria-hidden="true" className="block h-8 w-8 rounded-pill" style={{ background: laneVar(id) }} />
            <span className="font-num text-micro uppercase tracking-micro ink-micro">{t(`land.lane.${id}`)}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
