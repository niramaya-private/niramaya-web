"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type RefillRequest } from "@/lib/care";
import { useT } from "@/i18n";
import { timeAgo } from "@/lib/format";
import { Badge, Button, EmptyState, ErrorNote, StateBadge } from "@/components/ui";
import { Field } from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { FilterChip, Notice, SidePanel } from "@/components/app/primitives";
import { Fact, ListSkeleton, ROW_BUTTON, SafetyAlerts, SeverityChip } from "@/components/care/parts";

const STATUSES = ["requested", "approved", "declined", "cancelled", "all"] as const;

export function Refills() {
  const { t, lang } = useT();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("requested");
  const [open, setOpen] = useState<RefillRequest | null>(null);
  const { data, error, reload } = useLoad<RefillRequest[]>(`/api/doctor/refill-requests?status=${status}`, ["refill.update"]);
  return (
    <div className="flex flex-col gap-16">
      <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("care.tab.refills")}>
        {STATUSES.map((s) => <li key={s}><FilterChip active={status === s} onClick={() => setStatus(s)}>{s === "requested" ? t("care.refill.display.sent") : t(`care.refill.status.${s}`)}</FilterChip></li>)}
      </ul>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <ListSkeleton />}
      {data && data.length === 0 && <EmptyState message={t("care.refill.empty")} />}
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-12 p-0">
          {data.map((r) => (
            <li key={r.id}>
              <button type="button" className={ROW_BUTTON} onClick={() => setOpen(r)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-sans text-body-s font-semibold text-ink">{r.patient.name ?? "?"}{r.patient.age != null ? `, ${r.patient.age}` : ""}</span>
                  <span className="block truncate font-sans text-caption text-dim-2">{r.medicine.name} {r.medicine.dose_text} · {timeAgo(r.created_at, lang)}</span>
                </span>
                <span className="flex flex-none items-center gap-8">
                  <Badge tone={r.status === "approved" ? "confirmed" : r.status === "requested" ? "draft" : "neutral"}>{t(`care.refill.display.${r.display_status ?? "sent"}`)}</Badge>
                  <SeverityChip severity={r.safety.max_severity} count={r.safety.alert_count} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <RefillPanel key={open.id} r={open} onClose={() => setOpen(null)} onDone={() => { refreshBadges(); void reload(); }} />}
    </div>
  );
}

function RefillPanel({ r, onClose, onDone }: { r: RefillRequest; onClose: () => void; onDone: () => void }) {
  const { t, err, lang } = useT();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RefillRequest | null>(null);
  const cur = result ?? r;
  const critical = r.safety.max_severity === "critical";
  const closed = cur.status !== "requested";
  const n = note.trim().length;
  const approveOk = r.consent_active && (!critical || n >= 15);
  const declineOk = n >= 3;

  async function decide(decision: "approve" | "decline") {
    setBusy(true); setError(null);
    try {
      const { data } = await api<RefillRequest>(`/api/doctor/refill-requests/${r.id}/decide`, { body: { decision, note: note.trim() || undefined } });
      setResult(data); onDone();
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <SidePanel open onClose={onClose} title={r.patient.name ?? "?"} width={480}>
      <div className="flex flex-col gap-24 px-24 pb-24">
        <div className="grid grid-cols-2 gap-16">
          <Fact label={t("care.refill.medicine")}>{r.medicine.name} {r.medicine.dose_text}{r.medicine.generic ? ` (${r.medicine.generic})` : ""}</Fact>
          <Fact label={t("care.refill.requested")}>{timeAgo(r.created_at, lang)}</Fact>
          <Fact label={t("care.refill.reason")}>{r.reason ?? "–"}</Fact>
          <Fact label={t("care.refill.status")}>{t(`care.refill.display.${cur.display_status ?? "sent"}`)}</Fact>
        </div>
        <SafetyAlerts alerts={r.safety.alerts} checkedAt={r.safety.checked_at} />
        {!r.consent_active && !closed && <Notice title={t("error.CONSENT_REQUIRED")} />}
        {cur.doctor_note && <Fact label={t("care.note")}>{cur.doctor_note}</Fact>}
        {cur.renewal && (
          <div className="flex flex-wrap items-center gap-12 rounded-lg border-hair border-rule p-16">
            <StateBadge state={cur.renewal.status === "signed" ? "confirmed" : "draft"} />
            <span className="font-sans text-body-s text-ink">{t("care.refill.renewal")} {cur.renewal.number ?? ""}</span>
            <Link href={`/patients/${r.patient.id}?tab=records`} className="ml-auto font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("care.open_chart")}</Link>
          </div>
        )}
        {!closed && (
          <>
            <Field id="refill-note" label={critical ? t("care.refill.critical_reason") : t("care.note")}>
              <Textarea id="refill-note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            {error && <Notice title={error} />}
            <div className="flex flex-wrap gap-12">
              <Button disabled={busy || !approveOk} onClick={() => decide("approve")}>{critical ? t("care.refill.approve_critical") : t("care.refill.approve")}</Button>
              <Button variant="ghost" disabled={busy || !declineOk} onClick={() => decide("decline")}>{t("care.decline")}</Button>
            </div>
          </>
        )}
      </div>
    </SidePanel>
  );
}
