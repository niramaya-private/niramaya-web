"use client";
import { useRef, useState } from "react";
import { useT } from "@/i18n";
import { Button } from "@/components/shadcn/button";
import { Icon } from "@/components/app/icons";
import { Mark } from "@/components/art/mark";
import { ArrivalCard, type Arrival } from "./Arrival";
import { ScanDialog } from "./ScanDialog";

export type DeviceState = "none" | "offline" | "connected" | null;

/** The main panel: calm while nobody is here, a patient card when someone checks in. The camera is the only control. */
export function CheckIn({ arrival, device, busy, onStart, onDismiss, onScanned }: {
  arrival: Arrival | null; device: DeviceState; busy: boolean; onStart: () => void; onDismiss: () => void; onScanned: (a: Arrival) => void;
}) {
  const { t } = useT();
  const [scanning, setScanning] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const idleText = device === "connected" ? t("desk.checkin.idle_on") : device === "offline" ? t("desk.checkin.idle_off") : t("desk.checkin.idle_none");

  return (
    <section aria-labelledby="checkin-h" className="flex h-full min-h-[400px] flex-col rounded-card border-hair border-[color-mix(in_srgb,var(--pine-2)_16%,transparent)] bg-[linear-gradient(160deg,var(--hero-field)_0%,var(--ink-wash)_55%,var(--surface)_130%)] p-32 max-xl:p-26">
      <div className="mb-22 flex items-center justify-between gap-14">
        <h2 id="checkin-h" className="m-0 font-sans text-body font-semibold text-ink">{t("desk.checkin.title")}</h2>
        <Button ref={trigger} size="sm" variant="ghost" onClick={() => setScanning(true)} className="bg-surface">
          <Icon name="qr" size={15} />{t("desk.scan.camera")}
        </Button>
      </div>

      {arrival ? (
        <ArrivalCard key={arrival.patient_id} a={arrival} busy={busy} onStart={onStart} onDismiss={onDismiss} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center pb-22 text-center">
          <span className={device === "connected" ? "pulse-ring relative grid h-[88px] w-[88px] place-items-center rounded-pill bg-surface" : "relative grid h-[88px] w-[88px] place-items-center rounded-pill border-hair border-dashed border-dim bg-surface"}>
            <Mark size={40} className={device === "connected" ? "" : "opacity-40 grayscale"} />
          </span>
          <h3 className="m-0 mt-26 font-serif text-h2 font-medium text-ink">{t("desk.checkin.idle_title")}</h3>
          <p className="m-0 mt-10 max-w-[46ch] font-sans text-body text-dim-2">{idleText}</p>
        </div>
      )}
      <ScanDialog open={scanning} onClose={() => setScanning(false)} onScanned={onScanned} triggerRef={trigger} />
    </section>
  );
}
