"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { openFile } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Doc, Lab, Rx, Vax, VisitSummary } from "@/lib/types";
import { Badge, Button, FlagBadge, StateBadge } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { FilterChip, Helper, Panel } from "@/components/app/primitives";
import { RangeBar } from "./charts";
import { VisitSummaryModal } from "./VisitSummaryModal";

const SECTIONS = ["results", "prescriptions", "visits", "documents", "vaccines"] as const;
type Section = (typeof SECTIONS)[number];
const row = "flex items-center justify-between gap-12 border-b border-rule py-12 font-sans text-body-s last:border-b-0";

/** Results, prescriptions, visit summaries and documents: one section at a time. */
export function RecordsTab({ vax, onConfirmVax, labs, rxs, visits, docs, canWrite, review, onVoid, onError }: {
  vax: Vax[]; onConfirmVax: (id: string) => void; labs: Lab[]; rxs: Rx[]; visits: VisitSummary[]; docs: Doc[]; canWrite: boolean; review: (id: string, a: "confirm" | "discard") => void; onVoid: (id: string, reason: string) => Promise<void>; onError: (e: unknown) => void;
}) {
  const { t } = useT();
  const wanted = useSearchParams().get("section") ?? "";
  const [sec, setSec] = useState<Section>((SECTIONS as readonly string[]).includes(wanted) ? (wanted as Section) : "results");
  const [voiding, setVoiding] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [summaryRx, setSummaryRx] = useState<{ id: string; number: string | null } | null>(null);
  const counts: Record<Section, number> = { results: labs.length, prescriptions: rxs.length, visits: visits.length, documents: docs.length, vaccines: vax.length };
  return (
    <div>
      <ul className="m-0 mb-24 flex list-none flex-wrap gap-8 p-0" aria-label={t("chart.tab.records")}>
        {SECTIONS.map((x) => <li key={x}><FilterChip active={sec === x} onClick={() => setSec(x)}>{t(`pc.rec.${x}`)} {counts[x]}</FilterChip></li>)}
      </ul>
      <Panel>
        {sec === "results" && (labs.length === 0 ? <Helper>{t("pc.no_results")}</Helper> : (
          <ul className="m-0 list-none p-0">{labs.map((l) => (
            <li key={l.id} className={cn(row, l.status === "draft" && "-mx-12 bg-ink-wash px-12")}>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{l.analyte}</span><span className="text-caption text-dim-2">{l.ref_low !== null || l.ref_high !== null ? t("pc.ref", { low: l.ref_low ?? "–", high: l.ref_high ?? "–" }) : t("pc.no_ref")}</span></span>
              <span className="w-[110px] flex-none whitespace-nowrap font-semibold text-ink">{l.value} <span className="text-caption font-normal text-dim-2">{l.unit}</span></span>
              <RangeBar value={l.value} low={l.ref_low} high={l.ref_high} />
              <span className="flex w-[190px] flex-none items-center justify-end gap-8"><FlagBadge flag={l.flag} /><StateBadge state={l.status === "confirmed" ? "confirmed" : "draft"} /></span>
              {l.status === "draft" && <span className="flex flex-none gap-8"><Button disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => review(l.id, "confirm")}>{t("chart.confirm")}</Button><Button variant="ghost" disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => review(l.id, "discard")}>{t("chart.discard")}</Button></span>}
            </li>))}</ul>))}
        {sec === "prescriptions" && (rxs.length === 0 ? <Helper>{t("chart.rx_none")}</Helper> : (
          <ul className="m-0 list-none p-0">{rxs.map((r) => (
            <li key={r.id} className={cn(row, "flex-wrap")}>
              <span className="min-w-0"><span className="font-semibold text-ink">{r.number ?? "–"}</span><span className="block truncate text-caption text-dim-2">{r.items.filter((i) => i.action === "start").map((i) => i.name).join(", ")}</span></span>
              <span className="flex items-center gap-8"><Badge tone={r.status === "signed" ? "confirmed" : r.status === "voided" ? "danger" : "draft"}>{t(`rx.status.${r.status}`)}</Badge>
                {r.status !== "draft" && <Button variant="ghost" onClick={() => openFile(`/api/prescriptions/${r.id}/pdf`).catch(onError)}>{t("chart.open_pdf")}</Button>}
                {r.status === "signed" && <Button variant="ghost" onClick={() => setSummaryRx({ id: r.id, number: r.number })}>{t("care.summary.open")}</Button>}
                {r.status === "signed" && voiding !== r.id && <Button variant="ghost" disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => { setVoiding(r.id); setReason(""); }}>{t("rx.void")}</Button>}</span>
              {voiding === r.id && (
                <span className="flex w-full items-center gap-8 pt-8">
                  <input className="h-40 min-w-0 flex-1 rounded-pill border-panel border-rule bg-surface px-16 font-sans text-body-s text-ink" aria-label={t("rx.void_prompt")} placeholder={t("rx.void_prompt")} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
                  <Button disabled={reason.trim().length < 5} onClick={() => { void onVoid(r.id, reason.trim()).then(() => setVoiding(null)); }}>{t("rx.void")}</Button>
                  <Button variant="ghost" onClick={() => setVoiding(null)}>{t("common.cancel")}</Button>
                </span>
              )}
            </li>))}</ul>))}
        {sec === "visits" && (visits.length === 0 ? <Helper>{t("chart.visits_empty")}</Helper> : (
          <div className="flex flex-col gap-16">{visits.map((v) => (
            <section key={v.id}>
              <h4 className="m-0 mb-8 flex items-center gap-8 font-sans text-body-s font-semibold text-ink">{v.number ?? new Date(v.created_at).toLocaleDateString()}{v.machine_translated && <Badge tone="draft">{t("chart.machine_translated")}</Badge>}</h4>
              <ul className="m-0 list-disc pl-16 font-sans text-body-s leading-normal text-ink">{v.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </section>))}</div>))}
        {sec === "documents" && (docs.length === 0 ? <Helper>{t("pc.no_docs")}</Helper> : (
          <ul className="m-0 list-none p-0">{docs.map((d) => (
            <li key={d.id} className={row}>
              <span className="inline-flex min-w-0 items-center gap-8"><Icon name="consult" size={15} /><span className="truncate">{d.filename}</span></span>
              <span className="flex items-center gap-8"><Badge tone={d.status === "failed" ? "danger" : d.status === "processed" ? "confirmed" : "draft"}>{t(`chart.doc.status.${d.status}`)}</Badge>{d.note && <span className="max-w-[16rem] truncate text-caption text-dim-2" title={d.note}>{d.note}</span>}</span>
            </li>))}</ul>))}
        {sec === "vaccines" && (vax.length === 0 ? <Helper>{t("chart.vax.empty")}</Helper> : (
          <ul className="m-0 list-none p-0">{vax.map((v) => (
            <li key={v.id} className={cn(row, v.status === "draft" && "-mx-12 bg-ink-wash px-12")}>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{v.vaccine}{v.dose_number ? ` · ${t("chart.vax.dose", { n: v.dose_number })}` : ""}</span>
                <span className="text-caption text-dim-2">{new Date(v.administered_on).toLocaleDateString()}{v.source === "patient" ? ` · ${t("chart.vax.by_patient")}` : ""}</span></span>
              <span className="flex items-center gap-8"><StateBadge state={v.status === "confirmed" ? "confirmed" : "draft"} />
                {v.status === "draft" && <Button disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => onConfirmVax(v.id)}>{t("chart.vax.confirm")}</Button>}</span>
            </li>))}</ul>))}
      </Panel>
      {summaryRx && <VisitSummaryModal rxId={summaryRx.id} number={summaryRx.number} onClose={() => setSummaryRx(null)} />}
    </div>
  );
}
