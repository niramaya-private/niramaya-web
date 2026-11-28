"use client";

import Image from "next/image";

import { useT } from "@/i18n";

/**
 * An iPhone drawn in CSS (titanium frame, bezel, Dynamic Island) around a real screenshot of the patient app.
 * Everything is sized in em (1em = 1/25 of the phone width), so the whole device scales with one font-size.
 */
export function IPhone({ screen, className }: { screen: "today" | "share"; className?: string }) {
  const { t } = useT();
  return (
    <div className={`nl-iphone ${className ?? ""}`}>
      <i className="nl-ip-btn-l1" />
      <i className="nl-ip-btn-l2" />
      <i className="nl-ip-btn-r" />
      <div className="nl-ip-screen">
        <Image
          className="nl-ip-shot"
          src={screen === "today" ? "/art/app-today.webp" : "/art/app-share.webp"}
          width={700}
          height={1522}
          alt={t(screen === "today" ? "site.app.label.today" : "site.app.label.share")}
          sizes="320px"
        />
        <div className="nl-ip-island" />
      </div>
    </div>
  );
}
