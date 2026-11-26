"use client";
import { useRef, useState } from "react";
import { useT } from "@/i18n";
import { Button } from "@/components/shadcn/button";
import { Icon } from "@/components/app/icons";
import { Mark } from "@/components/art/mark";
import { ArrivalCard, type Arrival } from "./Arrival";
import { Avatar } from "@/components/app/primitives";
import { WaitPill, type Waiter } from "./Lists";
import { ScanDialog } from "./ScanDialog";

export type DeviceState = "none" | "offline" | "connected" | null;

/** The main panel: calm while nobody is here, a patient card when someone checks in. The camera is the only control. */
export function CheckIn({ arrival, next, minutes, device, busy, onStart, onStartNext, onDismiss, onScanned }: {
  arrival: Arrival | null; next: Waiter | null; minutes: number; onStartNext: (id: string) => void; device: DeviceState; busy: boolean; onStart: () => void; onDismiss: () => void; onScanned: (a: Arrival) => void;
}) {
  const { t } = useT();
  const [scanning, setScanning] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const idleText = device === "connected" ? t("desk.checkin.idle_on") : device === "offline" ? t("desk.checkin.idle_off") : t("desk.checkin.idle_none");

  return (
    <section aria-labelledby="checkin-h" className="flex h-full flex-col rounded-card border-hair border-[color-mix(in_srgb,var(--pine-2)_16%,transparent)] bg-[linear-gradient(160deg,var(--hero-field)_0%,var(--ink-wash)_55%,var(--surface)_130%)] p-22">
      <div className="mb-10 flex items-center justify-between gap-14">
        <h2 id="checkin-h" className="m-0 font-sans text-body font-semibold text-ink">{t("desk.checkin.title")}</h2>
        <Button ref={trigger} size="sm" variant="ghost" onClick={() => setScanning(true)} className="bg-surface">
          <Icon name="qr" size={15} />{t("desk.scan.camera")}
        </Button>
      </div>

      {arrival ? (
        <ArrivalCard key={arrival.patient_id} a={arrival} busy={busy} onStart={onStart} onDismiss={onDismiss} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center pb-4 text-center">
          <span className={device === "connected" ? "pulse-ring relative grid h-[48px] w-[48px] place-items-center rounded-pill bg-surface" : "relative grid h-[48px] w-[48px] place-items-center rounded-pill border-hair border-dashed border-dim bg-surface"}>
            <Mark size={22} className={device === "connected" ? "" : "opacity-40 grayscale"} />
          </span>
          <h3 className="m-0 mt-10 font-serif text-h3 font-medium text-ink">{t("desk.checkin.idle_title")}</h3>
          <p className="m-0 mt-6 max-w-[54ch] font-sans text-body-s text-dim-2">{idleText}</p>
          {next && (
            <div className="mt-14 flex w-full max-w-[560px] items-center gap-14 rounded-notice border-hair border-rule bg-surface px-18 py-12 text-left">
              <Avatar name={next.name} seed={next.patient_id} age={next.age} size={44} />
              <div className="min-w-0 flex-1">
                <p className="m-0 font-sans text-caption text-dim-2">{t("desk.next_up")}</p>
                <p className="m-0 truncate font-sans text-body font-semibold text-ink">{next.name}</p>
              </div>
              <WaitPill minutes={minutes} />
              <Button size="sm" disabled={busy} onClick={() => onStartNext(next.patient_id)}>{t("desk.start_consult")}</Button>
            </div>)}
        </div>
      )}
      <ScanDialog open={scanning} onClose={() => setScanning(false)} onScanned={onScanned} triggerRef={trigger} />
    </section>
  );
}
