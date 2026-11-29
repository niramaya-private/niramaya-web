"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type PendingAppointment } from "@/lib/care";
import { useT } from "@/i18n";
import { Badge, Button, EmptyState, ErrorNote } from "@/components/ui";
import { Textarea } from "@/components/shadcn/textarea";
import { Field } from "@/components/app/form";
import { Notice } from "@/components/app/primitives";
import { ListSkeleton, useWhen } from "@/components/care/parts";
import { MoveAppointment } from "./MoveAppointment";

export function Appointments() {
  const { t } = useT();
  const { data, error, reload } = useLoad<PendingAppointment[]>("/api/appointments/pending", ["appointment.update"]);
  return (
    <div className="flex flex-col gap-16">
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <ListSkeleton />}
      {data && data.length === 0 && <EmptyState message={t("care.appt.empty")} />}
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-12 p-0">
          {data.map((a) => <li key={a.id}><Row a={a} onDone={() => { refreshBadges(); void reload(); }} /></li>)}
        </ul>
      )}
    </div>
  );
}

function Row({ a, onDone }: { a: PendingAppointment; onDone: () => void }) {
  const { t, err } = useT();
  const when = useWhen();
  const [declining, setDeclining] = useState(false);
  const [moving, setMoving] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function act(kind: "confirm" | "decline") {
    setBusy(true); setError(null);
    try { await api(`/api/appointments/${a.id}/${kind}`, { body: kind === "decline" ? { note: note.trim() || undefined } : {} }); onDone(); }
    catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col gap-12 rounded-lg border-hair border-rule bg-surface px-16 py-12">
      <div className="flex flex-wrap items-center justify-between gap-16">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-sans text-body-s font-semibold text-ink">{a.patient_name ?? "?"}{a.age != null ? `, ${a.age}` : ""}</span>
          <span className="block break-words font-sans text-caption text-dim-2">{when(a.starts_at)}{a.reason ? ` · ${a.reason}` : ""}</span>
          {a.rescheduled_from && <span className="block font-sans text-caption text-dim-2">{t("care.appt.moved", { from: when(a.rescheduled_from) })}</span>}
        </span>
        <span className="flex flex-none items-center gap-8">
          <Badge tone="draft">{t(`appt.status.${a.display_status ?? "requested"}`)}</Badge>
          {!declining && <>
            <Button size="xs" disabled={busy} onClick={() => act("confirm")}>{t("care.appt.confirm")}</Button>
            <Button size="xs" variant="ghost" disabled={busy} onClick={() => setMoving(true)}>{t("care.appt.move")}</Button>
            <Button size="xs" variant="ghost" disabled={busy} onClick={() => setDeclining(true)}>{t("care.decline")}</Button>
          </>}
        </span>
      </div>
      {declining && (
        <div className="flex flex-col gap-12">
          <Field id={`dn-${a.id}`} label={t("care.note")}><Textarea id={`dn-${a.id}`} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex gap-12">
            <Button size="xs" disabled={busy} onClick={() => act("decline")}>{t("care.decline")}</Button>
            <Button size="xs" variant="ghost" onClick={() => setDeclining(false)}>{t("common.cancel")}</Button>
          </div>
        </div>
      )}
      {error && <Notice title={error} />}
      <MoveAppointment id={a.id} open={moving} onClose={() => setMoving(false)} onMoved={onDone} />
    </div>
  );
}
