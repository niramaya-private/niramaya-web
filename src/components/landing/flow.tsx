"use client";

import * as React from "react";

import { useT } from "@/i18n";
import { Art } from "@/components/art/art";
import { ScrollTrigger } from "./gsap-setup";
import { useMotion, rise } from "./use-gsap";
import { HoldCard, QrCard, SafetyCard, TranscriptCard } from "./mocks";

const STEPS = ["scan", "notes", "check", "sign"] as const;

function Visual({ id }: { id: (typeof STEPS)[number] }) {
  const { t } = useT();
  if (id === "scan")
    return (
      <div className="nl-vis nl-vis-scan">
        <div className="nl-vis-art nl-photo">
          <Art name="flow-qr" width={1200} height={900} position="52% 50%" alt={t("site.art.flow")} />
        </div>
        <div className="nl-vis-over nl-vis-over-r">
          <QrCard />
        </div>
      </div>
    );
  if (id === "notes")
    return (
      <div className="nl-vis nl-vis-pad">
        <TranscriptCard />
      </div>
    );
  if (id === "check")
    return (
      <div className="nl-vis nl-vis-pad">
        <SafetyCard />
      </div>
    );
  return (
    <div className="nl-vis nl-vis-pad">
      <HoldCard />
    </div>
  );
}

/**
 * The consult in four steps. On a wide screen the section pins and the scroll moves through the steps; the steps are
 * also buttons, so a keyboard user (or someone with reduced motion, where nothing pins) can open any step. On a
 * phone each step is a plain block with its picture under it.
 */
export function Flow() {
  const { t } = useT();
  const root = React.useRef<HTMLElement>(null);
  const [step, setStep] = React.useState(0);

  useMotion(root, ({ wide }) => {
    rise(root.current as HTMLElement);
    if (!wide) return;
    const pin = root.current?.querySelector<HTMLElement>(".nl-flow-pin");
    if (!pin) return;
    let last = 0;
    ScrollTrigger.create({
      trigger: pin,
      start: "top top",
      end: "+=300%",
      pin: true,
      onUpdate: (self) => {
        const s = Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length));
        if (s !== last) {
          last = s;
          setStep(s);
        }
      },
    });
  });

  return (
    <section ref={root} id="flow" className="nl-flow">
      <div className="nl-flow-pin">
        <div className="nl-container nl-flow-grid">
          <div className="nl-flow-copy">
            <h2 className="nl-serif nl-h2" data-rise>
              {t("site.flow.title")}
            </h2>
            <ol className="nl-flow-list">
              {STEPS.map((id, i) => (
                <li key={id} className={i === step ? "is-active" : ""}>
                  <button type="button" className="nl-flow-btn" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
                    <span className="nl-flow-n" aria-hidden>{i + 1}</span>
                    <span>
                      <b>{t(`site.flow.${id}.t`)}</b>
                      <span>{t(`site.flow.${id}.d`)}</span>
                    </span>
                  </button>
                  <div className="nl-flow-inline">
                    <Visual id={id} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="nl-flow-stage" aria-hidden>
            {STEPS.map((id, i) => (
              <div key={id} className={`nl-flow-panel ${i === step ? "is-active" : ""}`}>
                <Visual id={id} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
