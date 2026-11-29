"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type AbnormalResult } from "@/lib/care";
import { useT } from "@/i18n";
import { Badge, Button, EmptyState, ErrorNote, StateBadge } from "@/components/ui";
import { Textarea } from "@/components/shadcn/textarea";
import { Field } from "@/components/app/form";
import { FilterChip, Notice } from "@/components/app/primitives";
import { ListSkeleton } from "@/components/care/parts";

const STATUSES = ["draft", "confirmed", "all"] as const;

export function Results() {
  const { t } = useT();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("draft");
  const { data, meta, error, reload } = useLoad<AbnormalResult[]>(`/api/doctor/abnormal-results?status=${status}`, ["results.ready", "document.new"]);
  const skipped = Number(meta.skipped_no_consent ?? 0);
  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-center justify-between gap-12">
        <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("care.tab.results")}>
          {STATUSES.map((s) => <li key={s}><FilterChip active={status === s} onClick={() => setStatus(s)}>{s === "all" ? t("care.all") : t(`chart.state.${s}`)}</FilterChip></li>)}
        </ul>
        {skipped > 0 && <Badge tone="unknown">{t("care.results.skipped", { n: skipped })}</Badge>}
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <ListSkeleton />}
      {data && data.length === 0 && <EmptyState message={t("care.results.empty")} />}
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-12 p-0">
          {data.map((r) => <li key={r.id}><ResultRow r={r} onDone={() => { refreshBadges(); void reload(); }} /></li>)}
        </ul>
      )}
    </div>
  );
}

function ResultRow({ r, onDone }: { r: AbnormalResult; onDone: () => void }) {
  const { t, err } = useT();
  const [dismissing, setDismissing] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function act(kind: "confirm" | "dismiss") {
    setBusy(true); setError(null);
    try { await api(`/api/doctor/abnormal-results/${r.id}/${kind}`, { body: kind === "dismiss" ? { reason: reason.trim() } : {} }); onDone(); }
    catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const range = r.ref_low != null || r.ref_high != null ? t("pc.ref", { low: r.ref_low ?? "–", high: r.ref_high ?? "–" }) : t("pc.no_ref");
  const tone = r.severity === "critical" ? "danger" : r.severity === "unknown" ? "unknown" : "check";
  return (
    <div className="flex flex-col gap-12 rounded-lg border-hair border-rule bg-surface px-16 py-12">
      <div className="flex flex-wrap items-center justify-between gap-16">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-sans text-body-s font-semibold text-ink">{r.analyte} <span className="font-normal">{r.value ?? "–"} {r.unit ?? ""}</span></span>
          <span className="block truncate font-sans text-caption text-dim-2">
            <Link href={`/patients/${r.patient.id}?tab=records`} className="text-dim-2 underline underline-offset-4">{r.patient.name ?? "?"}</Link> · {range}
            {r.deviation_pct != null ? ` · ${Math.round(r.deviation_pct)}%` : ""}
          </span>
        </span>
        <span className="flex flex-none flex-wrap items-center justify-end gap-8">
          <Badge tone={tone}>{t(`care.results.sev.${r.severity}`)}</Badge>
          {r.flag !== "unknown" && <Badge tone="check">{t(`chart.flag.${r.flag}`)}</Badge>}
          <StateBadge state={r.state} />
          {r.state === "draft" && !dismissing && <>
            <Button size="xs" disabled={busy} onClick={() => act("confirm")}>{t("chart.confirm")}</Button>
            <Button size="xs" variant="ghost" disabled={busy} onClick={() => setDismissing(true)}>{t("care.results.dismiss")}</Button>
          </>}
        </span>
      </div>
      {dismissing && (
        <div className="flex flex-col gap-12">
          <Field id={`dr-${r.id}`} label={t("care.results.reason")}><Textarea id={`dr-${r.id}`} rows={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <div className="flex gap-12">
            <Button size="xs" disabled={busy || reason.trim().length < 3} onClick={() => act("dismiss")}>{t("care.results.dismiss")}</Button>
            <Button size="xs" variant="ghost" onClick={() => setDismissing(false)}>{t("common.cancel")}</Button>
          </div>
        </div>
      )}
      {error && <Notice title={error} />}
    </div>
  );
}
