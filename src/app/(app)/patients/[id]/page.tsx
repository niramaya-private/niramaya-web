"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, openFile } from "@/lib/api";
import type { Allergy, BodyArea, CareItem, Condition, Doc, Lab, Medication, PatientProfile, Rx, VisitSummary, VitalSummary } from "@/lib/types";
import { useT } from "@/i18n";
import { AskPanel } from "@/components/AskPanel";
import { BriefCard } from "@/components/BriefCard";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, ConsentRequired, EmptyState, ErrorNote, FlagBadge, Loading, StateBadge } from "@/components/ui";
import { RiskStrip } from "@/components/RiskStrip";

interface Chart {
  profile: PatientProfile; allergies: Allergy[]; conditions: Condition[]; meds: Medication[];
  vitals: VitalSummary[]; labs: Lab[]; docs: Doc[]; rxs: Rx[]; areas: BodyArea[]; care: CareItem[]; visits: VisitSummary[];
}

const TABS = ["overview", "medicines", "results", "visits", "documents", "careplan"] as const;
type Tab = (typeof TABS)[number];

function age(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob), n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

function Chart() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const router = useRouter();
  const [chart, setChart] = useState<Chart | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  const load = useCallback(async () => {
    setError(null);
    try {
      const get = <T,>(p: string) => api<T>(`/api/patients/${id}${p}`).then((r) => r.data);
      // Ask for the profile alone first. If consent is missing this is one denied (and audited) request, not seven.
      const profile = await get<PatientProfile>("");
      const [allergies, conditions, meds, vitals, labs, docs, rxs, areas, plan, visits] = await Promise.all([
        get<Allergy[]>("/allergies"), get<Condition[]>("/conditions"),
        get<Medication[]>("/medications?status=active"), get<VitalSummary[]>("/vitals/summary"),
        get<Lab[]>("/labs"), get<Doc[]>("/documents"), get<Rx[]>("/prescriptions"),
        get<BodyArea[]>("/body-areas"), get<{ items: CareItem[] }>("/care-plan"), get<VisitSummary[]>("/visit-summaries")]);
      setChart({ profile, allergies, conditions, meds, vitals, labs, docs, rxs, areas, care: plan.items, visits });
      setConsent(false);
    } catch (x) {
      if (x instanceof ApiError && x.code === "CONSENT_REQUIRED") { setConsent(true); setChart(null); } else setError(err(x));
    }
  }, [id, err]);
  useEffect(() => { load(); }, [load]);

  async function review(labId: string, action: "confirm" | "discard") {
    setActionError(null);
    try { await api(`/api/labs/${labId}/${action}`, { method: "POST" }); await load(); }
    catch (x) { setActionError(err(x)); if (x instanceof ApiError && x.code === "LAB_ALREADY_REVIEWED") await load(); }
  }

  if (consent) return <ConsentRequired patientId={id} onOpened={load} />;
  if (error) return <ErrorNote message={error} onRetry={load} />;
  if (!chart) return <Loading />;
  const { profile: p } = chart;
  const a = age(p.date_of_birth);
  const drafts = chart.labs.filter((l) => l.status === "draft");

  const tabNode: Record<Tab, React.ReactNode> = {
    overview: (
      <div className="space-y-6">
        <BriefCard patientId={id} />
        <AskPanel patientId={id} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title={t("chart.vitals")}>
            {chart.vitals.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
              <ul className="space-y-2 text-sm">{chart.vitals.map((v) => (
                <li key={v.type} className="flex items-center justify-between gap-2">
                  <span><span className="font-medium">{v.type.replace(/_/g, " ")}</span> <span className="font-data">{v.latest.value}{v.latest.value2 ? `/${v.latest.value2}` : ""} {v.unit}</span></span>
                  <span className="flex items-center gap-2"><FlagBadge flag={v.latest.flag} />{v.abnormal_7d > 0 && <Badge tone="check">{t("chart.abnormal", { n: v.abnormal_7d })}</Badge>}</span>
                </li>))}</ul>)}
          </Card>
          <Card title={t("risk.body")}>
            {chart.areas.length === 0 ? <p className="text-sm text-muted">{t("chart.body_none")}</p> : (
              <ul className="space-y-1 text-sm">{chart.areas.map((b) => (
                <li key={b.id} className="flex items-center justify-between"><span className="capitalize">{[b.side, b.area].filter(Boolean).join(" ")}</span>
                  <span className="flex items-center gap-2"><Badge tone={b.status === "unwell" ? "check" : "info"}>{b.status}</Badge><StateBadge state={b.confirmed ? "confirmed" : "draft"} /></span></li>))}</ul>)}
          </Card>
          <Card title={t("chart.allergies")}>
            {chart.allergies.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
              <ul className="space-y-1 text-sm">{chart.allergies.map((x) => (
                <li key={x.id}><span className="font-medium">{x.substance}</span>{x.reaction ? `, ${x.reaction}` : ""} {x.severity === "severe" && <Badge tone="danger">{x.severity}</Badge>}</li>))}</ul>)}
          </Card>
          <Card title={t("chart.conditions")}>
            {chart.conditions.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
              <ul className="space-y-1 text-sm">{chart.conditions.map((x) => <li key={x.id}>{x.name} <Badge>{x.status}</Badge></li>)}</ul>)}
          </Card>
        </div>
      </div>),
    medicines: (
      <Card title={t("chart.medications")}>
        {chart.meds.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
          <ul className="divide-y divide-line text-sm">{chart.meds.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
              <span><span className="font-medium">{m.name}</span> <span className="font-data">{m.dose_text}</span><br /><span className="text-muted">{t("chart.times", { times: m.times.join(", ") })}</span></span>
              <Badge tone="neutral">{m.source}</Badge></li>))}</ul>)}
      </Card>),
    results: (
      <Card title={t("chart.labs")}>
        {drafts.length > 0 && <p className="mb-3 rounded-lg border border-dashed border-muted/60 px-3 py-2 text-sm text-muted">{t("chart.draft_note")}</p>}
        {chart.labs.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr><th className="py-1">Test</th><th>Value</th><th>Range</th><th>Flag</th><th>State</th><th /></tr></thead>
            <tbody>{chart.labs.map((l) => (
              <tr key={l.id} className={`border-t border-line ${l.status === "draft" ? "bg-wash" : ""}`}>
                <td className="py-2 font-medium">{l.analyte}</td>
                <td className="font-data">{l.value} {l.unit}</td>
                <td className="font-data text-muted">{l.ref_low !== null || l.ref_high !== null ? `${l.ref_low ?? "-"} to ${l.ref_high ?? "-"}` : "-"}</td>
                <td><FlagBadge flag={l.flag} /></td>
                <td><StateBadge state={l.status === "confirmed" ? "confirmed" : "draft"} /></td>
                <td className="space-x-2 text-right">
                  {l.status === "draft" && <>
                    <Button onClick={() => review(l.id, "confirm")}>{t("chart.confirm")}</Button>
                    <Button variant="ghost" onClick={() => review(l.id, "discard")}>{t("chart.discard")}</Button></>}
                </td>
              </tr>))}</tbody>
          </table>)}
      </Card>),
    visits: (
      <div className="space-y-6">
        <Card title={t("chart.prescriptions")}>
          {chart.rxs.length === 0 ? <p className="text-sm text-muted">{t("chart.rx_none")}</p> : (
            <ul className="space-y-2 text-sm">{chart.rxs.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2">
                <span><span className="font-data font-medium">{r.number ?? "-"}</span> <span className="text-muted">{r.items.filter((i) => i.action === "start").map((i) => i.name).join(", ")}</span></span>
                <span className="flex items-center gap-2"><Badge tone={r.status === "signed" ? "confirmed" : r.status === "voided" ? "danger" : "draft"}>{t(`rx.status.${r.status}`)}</Badge>
                  {r.status !== "draft" && <Button variant="ghost" onClick={() => openFile(`/api/prescriptions/${r.id}/pdf`).catch((x) => setActionError(err(x)))}>{t("chart.open_pdf")}</Button>}</span>
              </li>))}</ul>)}
        </Card>
        {chart.visits.length === 0 ? <EmptyState message={t("chart.visits_empty")} /> : chart.visits.map((v) => (
          <Card key={v.id} title={v.number ?? new Date(v.created_at).toLocaleDateString()}>
            {v.machine_translated && <p className="mb-2"><Badge tone="draft">{t("chart.machine_translated")}</Badge></p>}
            <ul className="list-disc space-y-1 pl-5 text-sm">{v.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </Card>))}
      </div>),
    documents: (
      <Card title={t("chart.documents")}>
        {chart.docs.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
          <ul className="divide-y divide-line text-sm">{chart.docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2"><span>{d.filename}</span>
              <span className="flex items-center gap-2"><Badge tone={d.status === "failed" ? "danger" : d.status === "processed" ? "confirmed" : "draft"}>{t(`chart.doc.status.${d.status}`)}</Badge>
                {d.note && <span className="max-w-xs truncate text-xs text-muted" title={d.note}>{d.note}</span>}</span></li>))}</ul>)}
      </Card>),
    careplan: (
      <Card title={t("chart.tab.careplan")}>
        {chart.care.length === 0 ? <EmptyState message={t("chart.careplan_empty")} /> : (
          <ul className="divide-y divide-line text-sm">{chart.care.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2"><span>{c.text}</span>
              <span className="flex items-center gap-2">{c.due_on && <span className="font-data text-xs text-muted">{c.due_on}</span>}<Badge tone={c.status === "done" || c.status === "received" ? "confirmed" : "draft"}>{c.status}</Badge></span></li>))}</ul>)}
      </Card>),
  };

  return (
    <div>
      <RiskStrip allergies={chart.allergies} meds={chart.meds} conditions={chart.conditions} areas={chart.areas} allergiesKnown />
      <Link href="/desk" className="text-sm text-neem-700 underline">{t("chart.back")}</Link>
      <div className="mb-4 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{p.name ?? "?"}</h1>
          <p className="text-sm text-muted">{[a !== null ? t("chart.age", { age: a }) : null, p.sex, p.blood_group].filter(Boolean).join(" · ")}</p>
        </div>
        <Button onClick={async () => {
          setActionError(null);
          try { const { data } = await api<{ id: string }>("/api/consults", { body: { patient_id: id } }); router.push(`/consults/${data.id}`); }
          catch (x) { setActionError(err(x)); }
        }}>{t("chart.start_consult")}</Button>
      </div>
      {actionError && <div className="mb-4"><ErrorNote message={actionError} /></div>}
      <div role="tablist" aria-label={p.name ?? ""} className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {TABS.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`press -mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${tab === x ? "border-neem-600 text-neem-700" : "border-transparent text-muted hover:text-ink"}`}>{t(`chart.tab.${x}`)}</button>))}
      </div>
      <div key={tab} role="tabpanel" className="anim-rise">{tabNode[tab]}</div>
    </div>
  );
}

export default function PatientPage() {
  return <Shell roles={["doctor"]}><Chart /></Shell>;
}
