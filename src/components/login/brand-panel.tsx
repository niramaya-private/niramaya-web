"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { Mark } from "@/components/art/mark";
import { PillPattern } from "@/components/art/pattern";
import { gsap } from "@/components/landing/gsap-setup";
import { useMotion } from "@/components/landing/use-gsap";
import { QrCard, SafetyCard } from "@/components/landing/mocks";

/**
 * The brand side of the sign in screen: a clinic picture, the value story, and clinical cards that float and drift
 * against the pointer. With reduced motion, or without a mouse, everything sits still.
 */
export function BrandPanel() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);

  useMotion(root, () => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const el = root.current as HTMLElement;
    const movers = gsap.utils.toArray<HTMLElement>("[data-depth]", el).map((n) => ({
      x: gsap.quickTo(n, "x", { duration: 0.9, ease: "nmOut" }),
      y: gsap.quickTo(n, "y", { duration: 0.9, ease: "nmOut" }),
      d: Number(n.dataset.depth),
    }));
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      movers.forEach((m) => (m.x(px * m.d), m.y(py * m.d)));
    };
    const home = () => movers.forEach((m) => (m.x(0), m.y(0)));
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", home);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", home);
    };
  });

  return (
    <aside ref={root} className="nl-lp nl-dark">
      <div className="nl-lp-art" aria-hidden>
        <Art name="login-clinic" width={900} height={1200} eager position="50% 8%" />
      </div>
      <PillPattern className="nl-lp-pattern" />
      <div className="nl-lp-top">
        <Mark size={34} />
        <span className="nl-serif">{t("site.brand")}</span>
      </div>
      <div className="nl-lp-copy">
        <h2 className="nl-serif">{t("site.login.panel.title")}</h2>
        <p>{t("site.login.panel.sub")}</p>
      </div>
      <div className="nl-lp-card nl-lp-stop" data-depth="26">
        <div className="nl-float">
          <SafetyCard compact />
        </div>
      </div>
      <div className="nl-lp-card nl-lp-qr" data-depth="-34">
        <div className="nl-float nl-float-c">
          <QrCard compact />
        </div>
      </div>
    </aside>
  );
}
