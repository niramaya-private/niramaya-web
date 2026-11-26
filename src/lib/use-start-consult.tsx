"use client";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Modal } from "@/components/app/primitives";

interface Open { id: string; patient_id: string; patient_name: string | null; started_at: string }

/** "2 h 5 min" or "35 min": how long a consult has been open. */
export function openFor(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  return m >= 60 ? (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`) : `${m} min`;
}

/**
 * The one way every Start consult button begins a consult. A doctor has one open consult at a time: if one is already
 * open with the same patient it is simply resumed; with a different patient a dialog asks whether to resume it or end
 * it and start the new one. Render `dialog` somewhere on the page that calls `start`.
 */
export function useStartConsult() {
  const { t, err } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clash, setClash] = useState<{ open: Open; patientId: string } | null>(null);

  const create = useCallback(async (patientId: string) => {
    const { data } = await api<{ id: string }>("/api/consults", { body: { patient_id: patientId } });
    router.push(`/consults/${data.id}`);
  }, [router]);

  const start = useCallback(async (patientId: string) => {
    setBusy(true); setError(null);
    try {
      const { data } = await api<Open[]>("/api/consults?status=active");
      const same = data.find((c) => c.patient_id === patientId);
      if (same) { router.push(`/consults/${same.id}`); return; }
      const other = data[0];
      if (other) { setClash({ open: other, patientId }); return; }
      await create(patientId);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }, [create, err, router]);

  async function endAndStart() {
    if (!clash) return;
    setBusy(true); setError(null);
    try {
      await api(`/api/consults/${clash.open.id}/end`, { method: "POST" });
      const id = clash.patientId;
      setClash(null);
      await create(id);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  const dialog = (
    <Modal open={!!clash} onClose={() => setClash(null)} title={t("consult.open_title")} className="max-w-[480px]"
      footer={<>
        <Button variant="ghost" onClick={() => setClash(null)}>{t("common.cancel")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => void endAndStart()}>{t("consult.open_end_new")}</Button>
        <Button onClick={() => { const id = clash?.open.id; setClash(null); if (id) router.push(`/consults/${id}`); }}>{t("consult.open_resume")}</Button>
      </>}>
      {clash && <p className="m-0 font-sans text-body text-ink">{t("consult.open_body", { name: clash.open.patient_name ?? "?", time: openFor(clash.open.started_at) })}</p>}
      {error && <p role="alert" className="m-0 mt-12 font-sans text-caption text-alert">{error}</p>}
    </Modal>
  );

  return { start, busy, error, dialog };
}
