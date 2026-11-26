"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Modal } from "@/components/app/primitives";
import type { Arrival } from "./Arrival";

/** A Niramaya code starts with NP1: (current, 14 characters), NQ: or niramaya:patient: (older forms). The API decides everything else. */
const looksLikeOurs = (code: string) => /^(NP1:|NQ:|niramaya:patient:)/i.test(code.trim());
const RESCAN_MS = 2600;

type Phase = "starting" | "scanning" | "nocamera" | "denied" | "failed" | "sending" | "success";

/** The camera, a framing guide and one line saying what is happening. Mounted only while the dialog is open, so the camera stops on close. */
function Viewfinder({ onDone, onClose }: { onDone: (a: Arrival) => void; onClose: () => void }) {
  const { t, err } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("starting");
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  // The camera must not restart when a parent re-renders, so the latest callbacks are read through a ref.
  const latest = useRef({ onDone, t, err });
  latest.current = { onDone, t, err };

  useEffect(() => {
    let dead = false;
    let scanner: import("qr-scanner").default | null = null;
    let lastCode = "";
    let lastAt = 0;
    setPhase("starting"); setProblem(null);

    (async () => {
      const { default: QrScanner } = await import("qr-scanner");
      if (dead || !video.current) return;
      if (!navigator.mediaDevices?.getUserMedia || !(await QrScanner.hasCamera())) { if (!dead) setPhase("nocamera"); return; }

      const handle = async (code: string) => {
        const now = Date.now();
        if (code === lastCode && now - lastAt < RESCAN_MS) { lastAt = now; return; } // the same bad code stays in view: say it once
        lastCode = code; lastAt = now;
        if (!looksLikeOurs(code)) { setProblem(latest.current.t("desk.scan.bad")); return; }
        scanner?.pause();
        setPhase("sending"); setProblem(null);
        try {
          const { data } = await api<Arrival>("/api/desk/scan", { body: { qr_string: code.trim() } });
          if (dead) return;
          setPhase("success");
          setTimeout(() => { if (!dead) latest.current.onDone(data); }, 650);
        } catch (x) {
          if (dead) return;
          setProblem(latest.current.err(x)); setPhase("scanning");
          scanner?.start().catch(() => undefined);
        }
      };

      scanner = new QrScanner(video.current, (r) => { void handle(r.data); }, {
        preferredCamera: "environment", maxScansPerSecond: 8, returnDetailedScanResult: true,
        highlightScanRegion: false, highlightCodeOutline: false,
        onDecodeError: () => undefined, // fires on every frame with no code in it
      });
      try {
        await scanner.start();
        if (!dead) setPhase("scanning");
      } catch (x) {
        if (dead) return;
        const msg = String(x);
        setPhase(/NotAllowed|Permission|denied/i.test(msg) ? "denied" : /NotFound|not found|Overconstrained/i.test(msg) ? "nocamera" : "failed");
      }
    })();

    return () => { dead = true; scanner?.stop(); scanner?.destroy(); };
  }, [attempt]);

  const live = phase === "scanning" || phase === "sending" || phase === "success";
  const message =
    phase === "starting" ? t("desk.scan.starting")
    : phase === "nocamera" ? t("desk.scan.nocamera")
    : phase === "denied" ? t("desk.scan.denied")
    : phase === "failed" ? t("desk.scan.failed")
    : phase === "sending" ? t("desk.scan.sending")
    : phase === "success" ? t("desk.scan.done")
    : problem ?? t("desk.scan.help");

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-notice bg-rail">
        <video ref={video} muted playsInline className={cn("h-full w-full object-cover transition-opacity duration-modal ease-out", live ? "opacity-100" : "opacity-0")} />
        {live && (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className={cn("relative h-[66%] aspect-square transition-colors duration-hover", phase === "success" ? "text-mint" : "text-mint")}>
              {["left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-[18px]", "right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-[18px]", "bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-[18px]", "bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-[18px]"].map((c) => (
                <span key={c} className={cn("absolute h-[26%] w-[26%] border-current", c)} />))}
            </div>
          </div>)}
        {phase === "success" && <div aria-hidden className="arrive-in absolute inset-0 grid place-items-center bg-[color-mix(in_srgb,var(--rail)_55%,transparent)] text-mint"><Icon name="check" size={56} /></div>}
        {!live && (
          <div className="absolute inset-0 grid place-items-center p-22 text-center">
            <Icon name={phase === "starting" ? "qr" : "alert"} size={30} className="text-rail-dim" />
          </div>)}
      </div>

      <p role={problem && phase === "scanning" ? "alert" : "status"} className={cn("m-0 mt-14 min-h-[2.9em] text-center font-sans text-body-s", problem && phase === "scanning" ? "font-semibold text-alert" : "text-dim-2")}>{message}</p>

      <div className="mt-6 flex justify-center gap-10">
        {(phase === "denied" || phase === "nocamera" || phase === "failed") && <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>{t("desk.scan.retry")}</Button>}
        <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
      </div>
    </div>
  );
}

/** Scan a patient code with this computer's camera, the backup for when there is no desk device. */
export function ScanDialog({ open, onClose, onScanned, triggerRef }: {
  open: boolean; onClose: () => void; onScanned: (a: Arrival) => void; triggerRef?: React.RefObject<HTMLElement | null>;
}) {
  const { t } = useT();
  return (
    <Modal open={open} onClose={onClose} triggerRef={triggerRef} title={t("desk.scan.title")} className="max-w-[540px]">
      <Viewfinder onClose={onClose} onDone={(a) => { onScanned(a); onClose(); }} />
    </Modal>
  );
}
