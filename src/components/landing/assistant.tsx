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
    const turns = q("[data-turn]");
    gsap.set(turns, { opacity: 0, y: 12 });
    ScrollTrigger.create({
      trigger: q(".nl-chat")[0],
      start: "top 72%",
      once: true,
      onEnter: () => {
        const tl = gsap.timeline({ defaults: { ease: "nmOut", duration: 0.45 } });
        // The question lands, the tool steps follow it, the answer comes after a beat, the refusal last.
        tl.to(turns[0], { opacity: 1, y: 0 }, 0)
          .to(turns[1], { opacity: 1, y: 0 }, 0.55)
          .to(turns[2], { opacity: 1, y: 0 }, 1.25)
          .to(turns[3], { opacity: 1, y: 0 }, 2.5)
          .to(turns[4], { opacity: 1, y: 0 }, 3.1);
      },
    });
  });

  const points = [
    [ChatIcon, "p1"],
    [BookIcon, "p2"],
    [UsersIcon, "p3"],
  ] as const;

  return (
    <section ref={root} id="assistant" className="nl-assist">
      <div className="nl-wrap nl-assist-grid">
        <div className="nl-assist-vis">
          <div className="nl-assist-art">
            <Art name="assistant-library" width={1200} height={900} alt={t("site.art.assistant")} />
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
