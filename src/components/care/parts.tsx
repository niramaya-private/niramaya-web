"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { fmtDate, fmtTime } from "@/lib/format";
import { alertTone, type AlertSeverity, type CareTask } from "@/lib/care";
import type { Alert } from "@/lib/types";
import { Badge, SeverityBanner, StateBadge } from "@/components/ui";
import { Button } from "@/components/ui";
import { Field } from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { Input } from "@/components/shadcn/input";
import { Select } from "@/components/app/form";
import { Modal, Notice, Skeleton } from "@/components/app/primitives";
import { api } from "@/lib/api";
import { refreshBadges } from "@/lib/care";

export const MEASURES = ["blood_pressure", "blood_glucose", "heart_rate", "weight", "spo2", "temperature", "respiratory_rate"] as const;

/** A date and a time through the locale formatter. */
export function useWhen() {
  const { lang } = useT();
  return (iso: string) => `${fmtDate(iso, lang, { day: "numeric", month: "short", year: "numeric" })}, ${fmtTime(iso, lang)}`;
}

/** The severity of the engine result: a word and a count, never colour alone. No alerts is still a draft machine result, not "safe". */
export function SeverityChip({ severity, count }: { severity: AlertSeverity; count: number }) {
  const { t } = useT();
  if (severity === "none") return <Badge tone="draft">{t("care.safety.none")}</Badge>;
  return <Badge tone={severity === "critical" ? "danger" : severity === "warning" ? "check" : "info"}>{t(`care.safety.${severity}`)} {count}</Badge>;
}

export function SafetyAlerts({ alerts, checkedAt }: { alerts: Alert[]; checkedAt?: string }) {
  const { t } = useT();
  const when = useWhen();
  return (
    <div className="flex flex-col gap-12">
      <div className="flex items-center justify-between gap-12">
        <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.safety.title")}</h3>
        <StateBadge state="draft" />
      </div>
      {alerts.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.safety.none")}</p> : alerts.map((a) => (
        <SeverityBanner key={a.key} severity={alertTone(a.severity)} title={a.message}>
          {a.drug}{a.other ? ` / ${a.other}` : ""}
        </SeverityBanner>
      ))}
      {checkedAt ? <p className="m-0 font-sans text-caption text-dim-2">{t("care.safety.checked", { at: when(checkedAt) })}</p> : null}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return <div className="flex flex-col gap-12" aria-busy="true">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-lg" />)}</div>;
}

/** A one line "label: value" pair. */
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <span className="font-sans text-caption font-medium text-dim-2">{label}</span>
      <span className="min-w-0 break-words font-sans text-body-s text-ink">{children}</span>
    </div>
  );
}

export const ROW_BUTTON = "flex w-full min-w-0 items-center justify-between gap-16 rounded-lg border-hair border-rule bg-surface px-16 py-12 text-left transition-colors duration-hover ease-out hover:bg-ink-wash";

export function TaskStateBadge({ task }: { task: Pick<CareTask, "state" | "late"> }) {
  const { t } = useT();
  const tone = task.state === "overdue" ? "check" : task.state === "done" ? "confirmed" : task.state === "cancelled" ? "unknown" : "neutral";
  return <Badge tone={tone}>{t(`care.task.state.${task.state}`)}{task.late ? ` · ${t("care.task.late")}` : ""}</Badge>;
}

/** The reading a patient logged with a task. The flag is the API's; a missing flag reads Unknown. */
export function ReadingLine({ reading }: { reading: NonNullable<CareTask["reading"]> }) {
  const { t } = useT();
  const v = reading.value2 != null ? `${reading.value}/${reading.value2}` : `${reading.value}`;
  const flag = reading.flag && reading.flag !== "normal" ? reading.flag : null;
  return (
    <span className="inline-flex flex-wrap items-center gap-8 font-sans text-body-s text-ink">
      <span className="text-dim-2">{t(`care.measure.${reading.type}`)}</span>
      <span className="font-semibold">{v} {reading.unit}</span>
      {reading.flag === "normal" ? null : <Badge tone={flag === "unknown" || !flag ? "unknown" : "check"}>{t(`chart.flag.${flag ?? "unknown"}`)}</Badge>}
    </span>
  );
}

/** Create a follow-up task for a patient. Used in the chart and the inbox. */
export function TaskModal({ open, onClose, patientId, patients, onCreated }: {
  open: boolean; onClose: () => void; patientId?: string; patients?: { id: string; name: string | null }[]; onCreated: () => void;
}) {
  const { t, err } = useT();
  const [pid, setPid] = useState(patientId ?? "");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [measure, setMeasure] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = patientId ?? pid;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api(`/api/patients/${target}/tasks`, { body: { title: title.trim(), instructions: instructions.trim() || undefined, due_at: new Date(due).toISOString(), measure_type: measure || undefined } });
      setTitle(""); setInstructions(""); setDue(""); setMeasure("");
      refreshBadges(); onCreated(); onClose();
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title={t("care.task.new")}
      footer={<>
        <Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
        <Button type="submit" form="task-form" disabled={busy || !target || !title.trim() || !due}>{t("care.task.create")}</Button>
      </>}>
      <form id="task-form" onSubmit={save} className="flex flex-col gap-16">
        {!patientId && (
          <Field id="task-patient" label={t("care.field.patient")}>
            <Select id="task-patient" value={pid} onChange={(e) => setPid(e.target.value)}>
              <option value="">{t("care.field.choose")}</option>
              {(patients ?? []).map((p) => <option key={p.id} value={p.id}>{p.name ?? "?"}</option>)}
            </Select>
          </Field>
        )}
        <Field id="task-title" label={t("care.task.title")}><Input id="task-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field id="task-instr" label={t("care.task.instructions")}><Textarea id="task-instr" rows={3} maxLength={500} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-16">
          <Field id="task-due" label={t("care.task.due")}><Input id="task-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <Field id="task-measure" label={t("care.task.measure")}>
            <Select id="task-measure" value={measure} onChange={(e) => setMeasure(e.target.value)}>
              <option value="">{t("care.task.measure_none")}</option>
              {MEASURES.map((m) => <option key={m} value={m}>{t(`care.measure.${m}`)}</option>)}
            </Select>
          </Field>
        </div>
        {error && <Notice title={error} />}
      </form>
    </Modal>
  );
}
