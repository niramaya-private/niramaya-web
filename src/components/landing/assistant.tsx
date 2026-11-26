"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { BookIcon, ChatIcon, UsersIcon } from "@/components/art/icons";
import { Art } from "@/components/art/art";
import { gsap, ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { ChatMock } from "./mocks";

/** The assistant: cites a source or refuses, reads the doctor's own protocols, remembers how the doctor practises. */
export function Assistant() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    rise(root.current as HTMLElement);
    const q = gsap.utils.selector(root);
    const chat = q(".nl-chat")[0];
    const turn = (n: string) => chat.querySelector<HTMLElement>(`[data-turn="${n}"]`) as HTMLElement;
    const [q1, steps, ans, q2, ref] = ["q1", "steps", "a", "q2", "r"].map(turn);
    const dots = chat.querySelector(".nl-dots") as HTMLElement;
    const lis = Array.from(steps.querySelectorAll<HTMLElement>("li"));
    const ticks = lis.map((li) => li.querySelector("i") as HTMLElement);
    const cites = Array.from(chat.querySelectorAll<HTMLElement>("[data-cite]"));
    const ghosts = [q1.querySelector(".nl-ghost"), ans.querySelector(".nl-ghost")] as HTMLElement[];

    // Streams `host`'s own text into its overlay, by character or by word.
    const stream = (host: HTMLElement, by: "chars" | "words", seconds: number) => {
      const full = host.querySelector(".nl-ghost")?.textContent ?? "";
      const typed = host.querySelector(".nl-typed") as HTMLElement;
      const parts = by === "words" ? full.split(/(\s+)/) : Array.from(full);
      const o = { n: 0 };
      return gsap.to(o, { n: parts.length, duration: seconds, ease: "none", onUpdate: () => (typed.textContent = parts.slice(0, Math.round(o.n)).join("")) });
    };
    const reset = () => {
      gsap.set([q1, steps, ans, q2, ref], { opacity: 0, y: 10 });
      gsap.set(ghosts, { color: "transparent" });
      gsap.set(lis, { opacity: 0.4 });
      gsap.set(ticks, { scale: 0.4, opacity: 0 });
      gsap.set(cites, { opacity: 0, scale: 0.96 });
      gsap.set(dots, { opacity: 0 });
      chat.querySelectorAll<HTMLElement>(".nl-typed").forEach((n) => (n.textContent = ""));
    };

    const tl = gsap.timeline({ paused: true, defaults: { ease: "nmOut" } });
    tl.to(q1, { opacity: 1, y: 0, duration: 0.35 })
      .add(stream(q1, "chars", 1.4), "-=0.1")
      .to(steps, { opacity: 1, y: 0, duration: 0.3 }, "+=0.25")
      .to(dots, { opacity: 1, duration: 0.2 }, "<");
    lis.forEach((li, i) => tl.to(li, { opacity: 1, duration: 0.25 }, "+=0.2").to(ticks[i], { scale: 1, opacity: 1, duration: 0.25 }, "<+0.12"));
    tl.to(dots, { opacity: 0, duration: 0.2 }, "+=0.15")
      .set(ans, { opacity: 1, y: 0 })
      .add(stream(ans, "words", 1.7), "<")
      .to(cites, { opacity: 1, scale: 1, duration: 0.3, stagger: 0.04 }, ">")
      .to(q2, { opacity: 1, y: 0, duration: 0.35 }, "+=0.6")
      .to(ref, { opacity: 1, y: 0, duration: 0.5 }, "+=0.2");

    // Plays when the card comes into view; it plays again only if the visitor left and came back after a pause.
    let endedAt = -Infinity;
    tl.eventCallback("onComplete", () => (endedAt = performance.now()));
    const play = () => {
      if (tl.isActive() || performance.now() - endedAt < 8000) return;
      reset();
      tl.restart();
    };
    reset();
    ScrollTrigger.create({ trigger: chat, start: "top 78%", end: "bottom top", onEnter: play, onEnterBack: play });
  });

  const points = [
    [ChatIcon, "p1"],
    [BookIcon, "p2"],
    [UsersIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="assistant" className="nl-assist">
      <div className="nl-container nl-assist-grid">
        <div className="nl-assist-vis">
          <div className="nl-assist-art nl-photo">
            <Art name="assistant-library" width={1200} height={900} position="30% 50%" alt={t("site.art.assistant")} />
          </div>
          <ChatMock />
        </div>
        <div className="nl-assist-copy">
          <h2 className="nl-serif nl-h2" data-rise>
            {t("site.assist.title")}
          </h2>
          <p className="nl-lead" data-rise>{t("site.assist.sub")}</p>
          <ul className="nl-points nl-points-light">
            {points.map(([Icon, k]) => (
              <li key={k} data-rise>
                <span className="nl-points-ic">
                  <Icon size={20} />
                </span>
                <div>
                  <b>{t(`site.assist.${k}.t`)}</b>
                  <p>{t(`site.assist.${k}.d`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
