"use client";
import { useState } from "react";
import { openFile } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Doc, Lab, Rx, VisitSummary } from "@/lib/types";
import { Badge, Button, FlagBadge, StateBadge } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Helper, Panel } from "@/components/app/primitives";
import { RangeBar } from "./charts";

const SECTIONS = ["results", "prescriptions", "visits", "documents"] as const;
type Section = (typeof SECTIONS)[number];
const row = "flex items-center justify-between gap-12 border-b border-rule py-12 font-sans text-body-s last:border-b-0";

/** Results, prescriptions, visit summaries and documents: one section at a time. */
export function RecordsTab({ labs, rxs, visits, docs, review, onError }: {
  labs: Lab[]; rxs: Rx[]; visits: VisitSummary[]; docs: Doc[]; review: (id: string, a: "confirm" | "discard") => void; onError: (e: unknown) => void;
}) {
  const { t } = useT();
  const [sec, setSec] = useState<Section>("results");
  const counts: Record<Section, number> = { results: labs.length, prescriptions: rxs.length, visits: visits.length, documents: docs.length };
  return (
    <div>
      <div role="tablist" className="mb-14 flex w-fit gap-4 rounded-pill border-hair border-line bg-surface p-4">
        {SECTIONS.map((x) => (
          <button key={x} role="tab" aria-selected={sec === x} onClick={() => setSec(x)} className={cn("whitespace-nowrap rounded-pill px-[16px] py-6 font-sans text-body-s transition-colors duration-hover ease-out", sec === x ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>
            {t(`pc.rec.${x}`)} <span className="text-caption opacity-70">{counts[x]}</span></button>))}
      </div>
      <Panel>
        {sec === "results" && (labs.length === 0 ? <Helper>{t("pc.no_results")}</Helper> : (
          <ul className="m-0 list-none p-0">{labs.map((l) => (
            <li key={l.id} className={cn(row, l.status === "draft" && "-mx-12 bg-ink-wash px-12")}>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{l.analyte}</span><span className="text-caption text-dim-2">{l.ref_low !== null || l.ref_high !== null ? t("pc.ref", { low: l.ref_low ?? "–", high: l.ref_high ?? "–" }) : t("pc.no_ref")}</span></span>
              <span className="w-[110px] flex-none whitespace-nowrap font-semibold text-ink">{l.value} <span className="text-caption font-normal text-dim-2">{l.unit}</span></span>
              <RangeBar value={l.value} low={l.ref_low} high={l.ref_high} />
              <span className="flex w-[190px] flex-none items-center justify-end gap-8"><FlagBadge flag={l.flag} /><StateBadge state={l.status === "confirmed" ? "confirmed" : "draft"} /></span>
              {l.status === "draft" && <span className="flex flex-none gap-6"><Button onClick={() => review(l.id, "confirm")}>{t("chart.confirm")}</Button><Button variant="ghost" onClick={() => review(l.id, "discard")}>{t("chart.discard")}</Button></span>}
            </li>))}</ul>))}
        {sec === "prescriptions" && (rxs.length === 0 ? <Helper>{t("chart.rx_none")}</Helper> : (
          <ul className="m-0 list-none p-0">{rxs.map((r) => (
            <li key={r.id} className={row}>
              <span className="min-w-0"><span className="font-semibold text-ink">{r.number ?? "–"}</span><span className="block truncate text-caption text-dim-2">{r.items.filter((i) => i.action === "start").map((i) => i.name).join(", ")}</span></span>
              <span className="flex items-center gap-8"><Badge tone={r.status === "signed" ? "confirmed" : r.status === "voided" ? "danger" : "draft"}>{t(`rx.status.${r.status}`)}</Badge>
                {r.status !== "draft" && <Button variant="ghost" onClick={() => openFile(`/api/prescriptions/${r.id}/pdf`).catch(onError)}>{t("chart.open_pdf")}</Button>}</span>
            </li>))}</ul>))}
        {sec === "visits" && (visits.length === 0 ? <Helper>{t("chart.visits_empty")}</Helper> : (
          <div className="flex flex-col gap-18">{visits.map((v) => (
            <section key={v.id}>
              <h4 className="m-0 mb-6 flex items-center gap-10 font-sans text-body-s font-semibold text-ink">{v.number ?? new Date(v.created_at).toLocaleDateString()}{v.machine_translated && <Badge tone="draft">{t("chart.machine_translated")}</Badge>}</h4>
              <ul className="m-0 list-disc pl-18 font-sans text-body-s leading-[1.55] text-ink">{v.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </section>))}</div>))}
        {sec === "documents" && (docs.length === 0 ? <Helper>{t("pc.no_docs")}</Helper> : (
          <ul className="m-0 list-none p-0">{docs.map((d) => (
            <li key={d.id} className={row}>
              <span className="inline-flex min-w-0 items-center gap-10"><Icon name="consult" size={15} /><span className="truncate">{d.filename}</span></span>
              <span className="flex items-center gap-8"><Badge tone={d.status === "failed" ? "danger" : d.status === "processed" ? "confirmed" : "draft"}>{t(`chart.doc.status.${d.status}`)}</Badge>{d.note && <span className="max-w-[16rem] truncate text-caption text-dim-2" title={d.note}>{d.note}</span>}</span>
            </li>))}</ul>))}
      </Panel>
    </div>
  );
}
