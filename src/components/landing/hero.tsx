"use client";

import * as React from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { Ecg } from "@/components/art/ecg";
import { PillPattern } from "@/components/art/pattern";
import { ArrowIcon, HeartIcon } from "@/components/art/icons";
import { gsap } from "./gsap-setup";
import { useMotion } from "./use-gsap";
import { QrCard, SafetyCard, TranscriptCard } from "./mocks";

/**
 * The first screen. One orchestrated entrance: the headline is the lead, the sub copy and buttons follow it, the
 * picture reveals with a clip, the clinical cards settle last. On a wide screen with a mouse the cards drift
 * against the pointer (decoration only, and it stops under reduced motion).
 */
export function Hero() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, ({ wide }) => {
    const q = gsap.utils.selector(root);
    const tl = gsap.timeline({ defaults: { ease: "nmOut" } });
    tl.from(q("[data-h]"), { opacity: 0, y: 22, duration: 0.7, stagger: 0.09 }, 0)
      .from(q("[data-in]"), { opacity: 0, y: 14, duration: 0.55, stagger: 0.07 }, 0.25)
      .from(q("[data-frame]"), { clipPath: "inset(0 0 100% 0 round 32px)", duration: 0.9, ease: "nmInOut" }, 0.1)
      .from(q("[data-card]"), { opacity: 0, scale: 0.94, y: 18, duration: 0.55, stagger: 0.12 }, 0.7);

    if (!wide || !window.matchMedia("(pointer: fine)").matches) return;
    const art = root.current?.querySelector<HTMLElement>("[data-art]");
    if (!art) return;
    const movers = q("[data-depth]").map((el: Element) => ({
      x: gsap.quickTo(el, "x", { duration: 0.8, ease: "nmOut" }),
      y: gsap.quickTo(el, "y", { duration: 0.8, ease: "nmOut" }),
      d: Number((el as HTMLElement).dataset.depth),
    }));
    const move = (e: PointerEvent) => {
      const r = art.getBoundingClientRect();
      const px = (e.clientX - (r.left + r.width / 2)) / r.width;
      const py = (e.clientY - (r.top + r.height / 2)) / r.height;
      movers.forEach((m: { x: (v: number) => void; y: (v: number) => void; d: number }) => {
        m.x(-px * m.d);
        m.y(-py * m.d);
      });
    };
    const home = () => movers.forEach((m: { x: (v: number) => void; y: (v: number) => void }) => (m.x(0), m.y(0)));
    window.addEventListener("pointermove", move, { passive: true });
    art.addEventListener("pointerleave", home);
    return () => {
      window.removeEventListener("pointermove", move);
      art.removeEventListener("pointerleave", home);
    };
  });

  return (
    <section ref={root} className="nl-hero nl-dark">
      <div className="nl-hero-bg" aria-hidden>
        <PillPattern className="nl-hero-pattern" />
        <Ecg className="nl-hero-ecg" animate stroke="#62ebb3" />
      </div>
      <div className="nl-wrap nl-hero-grid">
        <div className="nl-hero-copy">
          <p className="nl-hero-pill" data-in>
            <span className="nl-pulse" aria-hidden>
              <HeartIcon size={15} />
            </span>
            {t("site.hero.kicker")}
          </p>
          <h1 className="nl-serif">
            <span data-h>{t("site.hero.title_a")}</span> <em data-h>{t("site.hero.title_b")}</em>
          </h1>
          <p className="nl-hero-sub" data-in>{t("site.hero.sub")}</p>
          <div className="nl-hero-cta" data-in>
            <Link href="/login" className="nl-btn nl-btn-mint">
              {t("site.hero.cta")} <ArrowIcon size={18} />
            </Link>
            <a href="#flow" className="nl-btn nl-btn-line">
              {t("site.hero.cta2")}
            </a>
          </div>
          <p className="nl-hero-note" data-in>{t("site.hero.note")}</p>
        </div>

        <div className="nl-hero-art" data-art>
          <div className="nl-hero-frame" data-frame>
            <Art name="hero-doctor" width={1200} height={900} eager alt={t("site.art.hero")} />
          </div>
          <div className="nl-hc nl-hc-stop" data-depth="30" data-card>
            <div className="nl-float">
              <SafetyCard compact />
            </div>
          </div>
          <div className="nl-hc nl-hc-notes" data-depth="18" data-card>
            <div className="nl-float nl-float-b">
              <TranscriptCard compact />
            </div>
          </div>
          <div className="nl-hc nl-hc-qr" data-depth="40" data-card>
            <div className="nl-float nl-float-c">
              <QrCard compact />
            </div>
          </div>
          <div className="nl-hc nl-hc-heart" data-depth="24" data-card>
            <div className="nl-ui nl-heart nl-float nl-float-b">
              <HeartIcon size={20} className="nl-pulse" />
              <div>
                <small>{t("site.mock.v.hr")}</small>
                <p>
                  <b>72</b> {t("site.mock.v.bpm")}
                </p>
              </div>
              <Ecg className="nl-heart-ecg" stroke="#1e9c84" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
