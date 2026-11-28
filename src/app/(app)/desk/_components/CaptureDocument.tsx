"use client";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";

type Phase = "idle" | "asking" | "waiting" | "captured" | "failed" | "offline";
type Cmd = { id: string; status: "queued" | "delivered" | "done" | "failed" | "expired"; error?: string | null };

/** Asks the paired desk device to photograph a document for this patient. The API checks consent and the device obeys. */
export function CaptureDocument({ patientId }: { patientId: string }) {
  const { t, err } = useT();
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const watch = (deviceId: string, id: string) => {
    timer.current = setTimeout(async () => {
      try {
        const c = (await api<Cmd>(`/api/doctor/devices/${deviceId}/commands/${id}`)).data;
        if (c.status === "done") { setPhase("captured"); return; }
        if (c.status === "failed" || c.status === "expired") { setProblem(c.status === "expired" ? t("desk.capture.expired") : t("desk.capture.failed")); setPhase("failed"); return; }
      } catch { /* a missed poll is fine, try again */ }
      watch(deviceId, id);
    }, 1500);
  };

  const ask = async () => {
    setPhase("asking"); setProblem(null);
    try {
      const devices = (await api<{ devices: { id: string; online: boolean }[] }>("/api/doctor/devices")).data.devices;
      const d = devices.find((x) => x.online);
      if (!d) { setPhase("offline"); return; }
      const c = (await api<Cmd>(`/api/doctor/devices/${d.id}/capture`, { body: { patient_id: patientId } })).data;
      setPhase("waiting");
      watch(d.id, c.id);
    } catch (x) {
      if (x instanceof ApiError && x.code === "DEVICE_OFFLINE") { setPhase("offline"); return; }
      setProblem(err(x)); setPhase("failed");
    }
  };

  const busy = phase === "asking" || phase === "waiting";
  return (
    <span className="inline-flex flex-wrap items-center gap-8" aria-live="polite">
      <Button variant="ghost" disabled={busy} onClick={ask}>{phase === "captured" ? t("desk.capture.again") : t("desk.capture")}</Button>
      {phase === "waiting" && <span className="font-sans text-caption text-dim-2">{t("desk.capture.waiting")}</span>}
      {phase === "captured" && <span className="font-sans text-caption font-semibold text-pine">{t("desk.capture.captured")}</span>}
      {phase === "offline" && <span className="font-sans text-caption text-dim-2">{t("desk.capture.offline")}</span>}
      {phase === "failed" && <span className="font-sans text-caption text-alert">{problem}</span>}
    </span>
  );
}
