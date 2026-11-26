"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Field } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Helper } from "@/components/app/primitives";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** The one place a QR code is read: paste it, or point the camera. The desk device's state sits beside it. */
export function ScanArea({ online, statusLabel, busy, error, onCode }: {
  online: boolean; statusLabel: string; busy: boolean; error: string | null; onCode: (code: string) => void;
}) {
  const { t } = useT();
  const [qr, setQr] = useState("");
  const [on, setOn] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const submit = useCallback((c: string) => onCode(c.trim()), [onCode]);

  useEffect(() => {
    if (!on) return;
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) { setUnsupported(true); setOn(false); return; }
    const det = new Ctor({ formats: ["qr_code"] });
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
        while (!stop && video.current) {
          const found = await det.detect(video.current).catch(() => []);
          if (found[0]?.rawValue) { setQr(found[0].rawValue); submit(found[0].rawValue); setOn(false); return; }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch { setUnsupported(true); setOn(false); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [on, submit]);

  return (
    <section id="scan" aria-labelledby="scan-h" className="rounded-panel border-hair border-rule bg-surface p-22 max-sm:p-18">
      <div className="flex flex-wrap items-center justify-between gap-x-14 gap-y-8">
        <h2 id="scan-h" className="m-0 font-disp text-h4 text-ink">{t("desk.scan.title")}</h2>
        {/* the spot where the desk device's state lives; it follows the live socket until the device reports itself */}
        <span data-device-status className="inline-flex items-center gap-8 font-sans text-caption font-semibold text-ink">
          <span aria-hidden className={cn("block h-[10px] w-[10px] rounded-pill", online ? "bg-ink" : "border-hair border-dashed border-dim")} />
          {t("desk.device")}: {statusLabel}
        </span>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(qr); }} className="mt-14 flex flex-wrap items-end gap-12">
        <div className="min-w-[14rem] flex-1">
          <Field id="qr-code" label={t("desk.scan.label")}>
            <Input id="qr-code" placeholder={t("desk.scan.placeholder")} value={qr} onChange={(e) => setQr(e.target.value)} className="py-10 text-body-s" />
          </Field>
        </div>
        <Button type="submit" disabled={busy || qr.trim().length < 10}>{t("desk.scan.submit")}</Button>
        <Button type="button" variant="ghost" onClick={() => { setUnsupported(false); setOn((v) => !v); }}>
          <Icon name="qr" size={15} />{on ? t("desk.scan.camera_stop") : t("desk.scan.camera")}
        </Button>
      </form>
      {on && <video ref={video} className="mt-14 w-full max-w-sm rounded-panel border-panel border-ink" muted playsInline />}
      {unsupported && <Helper className="mt-10">{t("desk.scan.camera_unsupported")}</Helper>}
      {error && <p role="alert" className="m-0 mt-10 text-caption font-semibold text-alert">{error}</p>}
    </section>
  );
}
