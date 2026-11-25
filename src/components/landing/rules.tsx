"use client";

/**
 * THE RULES
 *
 * Ink, entered through a diagonal. A prescription or a planned procedure is checked by fixed safety rules, not by a
 * model, and the section says what that looks like: findings, each with its source, each with a severity word.
 * Where the record has nothing to check against, the answer is "Not checked": never a green tick, and the product
 * never says safe.
 *
 * The oversized tether is the product's mark for "a rule found this". Same stroke as everywhere else: 1.6px,
 * dash 4 6, round caps.
 */

import * as React from "react";

import { gsap, MOTION_QUERY } from "./gsap-setup";
import { useIsoLayoutEffect } from "./use-motion";
import { useT } from "@/i18n";
import { LaneChip, Tether } from "./icons";
import { RULE_ROWS, laneVar } from "./data";

export function Rules() {
  const { t } = useT();
  const rootRef = React.useRef<HTMLElement>(null);

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia(root);

    mm.add(MOTION_QUERY, () => {
      const tl = gsap.timeline({
        defaults: { ease: "power4.out" },
        scrollTrigger: { trigger: root, start: "top 68%", once: true },
      });

      tl.from(".l-rules-say", { y: 40, opacity: 0, duration: 1 }, 0)
        // scaleX from the left edge. The dots survive because the dash pattern
        // is never touched.
        .from(".l-tether-long", { scaleX: 0, duration: 1.25, ease: "power3.out" }, 0.15)
        .from(".l-row", { x: -34, opacity: 0, duration: 0.75, stagger: 0.075 }, 0.55);
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="on-ink relative w-full bg-ink px-22 py-96 text-bg lg:px-44"
      style={{
        // A cut, not a rule. Static: clip-path is never animated here.
        // The negative margins MUST equal the cut depth exactly: the polygon's
        // left edge starts 3.2vw down, so anything less pulls the section up by
        // less than it clips off and a sliver of page ground shows through
        // under the diagonal.
        ["--cut" as string]: "3.2vw",
        clipPath: "polygon(0 var(--cut), 100% 0, 100% 100%, 0 calc(100% - var(--cut)))",
        marginTop: "calc(var(--cut) * -1)",
        marginBottom: "calc(var(--cut) * -1)",
      }}
    >
      <div className="l-parser-say">
        <p className="font-num text-meta uppercase tracking-label ink-micro">
          <span style={{ color: laneVar("risks") }}>§</span> 04: {t("land.rules.kicker")}
        </p>
        <h2
          className="mt-14 max-w-[16ch] font-disp uppercase"
          style={{ fontSize: "clamp(38px, 8vw, 140px)", lineHeight: 0.84, letterSpacing: "-0.05em" }}
        >
          {t("land.rules.title")}
        </h2>
        <p
          className="ink-prose mt-22 max-w-[52ch] font-sans"
          style={{ fontSize: "clamp(16px, 1.3vw, 22px)", lineHeight: 1.45 }}
        >
          {t("land.rules.body")}
        </p>
      </div>

      {/* the oversized tether, drawn across the section */}
      <div className="relative mt-64 h-24 w-full origin-left overflow-visible">
        <Tether
          className="l-tether-long absolute inset-0 h-24 w-full origin-left"
          stroke="var(--bg)"
        />
      </div>

      <ul className="mt-32">
        {RULE_ROWS.map((row) => (
          <li
            key={row.name}
            className="l-row ink-hair grid grid-cols-[16px_30px_1fr_auto] items-center gap-14 border-b-hair py-18"
          >
            <Tether className="h-[12px] w-[16px]" stroke="var(--bg)" />
            <LaneChip id={row.lane} size={30} />
            <div className="min-w-0">
              <p className="truncate font-sans text-body-s font-semibold">{row.name}</p>
              <p className="ink-micro truncate pt-4 font-num text-micro uppercase tracking-micro">
                {row.source}
              </p>
            </div>
            <p className="figure uppercase text-[clamp(13px,1.3vw,18px)]">{row.finding}</p>
          </li>
        ))}
      </ul>

      <p className="ink-micro mt-26 font-num text-micro uppercase tracking-micro">
        {t("land.rules.foot")}
      </p>
    </section>
  );
}
