"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStartConsult } from "@/lib/use-start-consult";
import { api, ApiError, openFile } from "@/lib/api";
import type { Allergy, BodyArea, CareItem, Condition, Doc, Lab, Medication, PatientProfile, Rx, VisitSummary, VitalSummary } from "@/lib/types";
import { useT } from "@/i18n";
import { AskPanel } from "@/components/AskPanel";
import { BriefCard } from "@/components/BriefCard";
import { Badge, Button, Card, ConsentRequired, EmptyState, ErrorNote, FlagBadge, Loading, Notice, StateBadge } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Avatar, Helper } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import { RiskStrip } from "@/components/RiskStrip";
import { MessagesList, MonitoringTab } from "@/components/MonitoringTab";
import { SendUpdateModal } from "@/components/SendUpdate";

interface Chart {
  profile: PatientProfile; allergies: Allergy[]; conditions: Condition[]; meds: Medication[];
  vitals: VitalSummary[]; labs: Lab[]; docs: Doc[]; rxs: Rx[]; areas: BodyArea[]; care: CareItem[]; visits: VisitSummary[];
}

const TABS = ["overview", "medicines", "results", "visits", "documents", "careplan", "monitoring"] as const;
type Tab = (typeof TABS)[number];

function age(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob), n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

export default function PatientPage() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const router = useRouter();
  const { start: startConsult, busy: starting, dialog: startDialog } = useStartConsult();
  const [chart, setChart] = useState<Chart | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [sending, setSending] = useState(false);
  const [msgKey, setMsgKey] = useState(0);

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

  const rowCls = "flex items-center justify-between gap-12 border-b border-rule py-10 text-body-s last:border-b-0";
  const none = <Helper>{t("common.none")}</Helper>;
  const list = "m-0 list-none p-0";
  const tabNode: Record<Tab, React.ReactNode> = {
    monitoring: (
      <div className="flex flex-col gap-22">
        <MonitoringTab patientId={id} />
        <MessagesList patientId={id} refreshKey={msgKey} />
      </div>),
    overview: (
      <div className="flex flex-col gap-22">
        <BriefCard patientId={id} />
        <AskPanel patientId={id} />
        <div className="grid gap-22 lg:grid-cols-2">
          <Card title={t("chart.vitals")}>
            {chart.vitals.length === 0 ? none : (
              <ul className={list}>{chart.vitals.map((v) => (
                <li key={v.type} className={rowCls}>
                  <span><span className="font-semibold capitalize">{v.type.replace(/_/g, " ")}</span> <span className="font-num">{v.latest.value}{v.latest.value2 ? `/${v.latest.value2}` : ""} {v.unit}</span></span>
                  <span className="flex items-center gap-8"><FlagBadge flag={v.latest.flag} />{v.abnormal_7d > 0 && <Badge tone="check">{t("chart.abnormal", { n: v.abnormal_7d })}</Badge>}</span>
                </li>))}</ul>)}
          </Card>
          <Card title={t("risk.body")}>
            {chart.areas.length === 0 ? <Helper>{t("chart.body_none")}</Helper> : (
              <ul className={list}>{chart.areas.map((b) => (
                <li key={b.id} className={rowCls}><span className="capitalize">{[b.side, b.area].filter(Boolean).join(" ")}</span>
                  <span className="flex items-center gap-8"><Badge tone={b.status === "unwell" ? "check" : "info"}>{b.status}</Badge><StateBadge state={b.confirmed ? "confirmed" : "draft"} /></span></li>))}</ul>)}
          </Card>
          <Card title={t("chart.allergies")}>
            {chart.allergies.length === 0 ? none : (
              <ul className={list}>{chart.allergies.map((x) => (
                <li key={x.id} className={rowCls}><span><span className="font-semibold">{x.substance}</span>{x.reaction ? `, ${x.reaction}` : ""}</span> {x.severity === "severe" && <Badge tone="danger">{x.severity}</Badge>}</li>))}</ul>)}
          </Card>
          <Card title={t("chart.conditions")}>
            {chart.conditions.length === 0 ? none : (
              <ul className={list}>{chart.conditions.map((x) => <li key={x.id} className={rowCls}><span>{x.name}</span> <Badge>{x.status}</Badge></li>)}</ul>)}
          </Card>
        </div>
      </div>),
    medicines: (
      <Card title={t("chart.medications")}>
        {chart.meds.length === 0 ? none : (
          <ul className={list}>{chart.meds.map((m) => (
            <li key={m.id} className={rowCls}>
              <span><span className="font-semibold">{m.name}</span> <span className="font-num">{m.dose_text}</span><span className="mt-2 block font-num text-micro uppercase tracking-micro text-dim-2">{t("chart.times", { times: m.times.join(", ") })}</span></span>
              <Badge tone="neutral">{m.source}</Badge></li>))}</ul>)}
      </Card>),
    results: (
      <Card title={t("chart.labs")}>
        {drafts.length > 0 && <div className="mb-14"><Notice>{t("chart.draft_note")}</Notice></div>}
        {chart.labs.length === 0 ? none : (
          <div role="region" aria-label={t("chart.labs")} tabIndex={0} className="-mx-4 overflow-x-auto px-4">
            <table className="w-full border-collapse text-left text-body-s">
              <thead><tr className="font-num text-micro uppercase tracking-micro text-dim">{["test", "value", "range", "flag", "state"].map((k) => <th key={k} className="border-b border-rule pb-8 pr-14 font-normal">{t(`chart.col.${k}`)}</th>)}<th className="border-b border-rule pb-8" /></tr></thead>
              <tbody>{chart.labs.map((l) => (
                <tr key={l.id} className={cn("border-b border-rule last:border-b-0", l.status === "draft" && "bg-ink-wash")}>
                  <td className="py-10 pr-14 font-semibold">{l.analyte}</td>
                  <td className="pr-14 font-num">{l.value} {l.unit}</td>
                  <td className="pr-14 font-num text-dim-2">{l.ref_low !== null || l.ref_high !== null ? `${l.ref_low ?? "-"} to ${l.ref_high ?? "-"}` : "-"}</td>
                  <td className="pr-14"><FlagBadge flag={l.flag} /></td>
                  <td className="pr-14"><StateBadge state={l.status === "confirmed" ? "confirmed" : "draft"} /></td>
                  <td className="py-8">
                    {l.status === "draft" && <div className="flex justify-end gap-8">
                      <Button onClick={() => review(l.id, "confirm")}>{t("chart.confirm")}</Button>
                      <Button variant="ghost" onClick={() => review(l.id, "discard")}>{t("chart.discard")}</Button></div>}
                  </td>
                </tr>))}</tbody>
            </table>
          </div>)}
      </Card>),
    visits: (
      <div className="flex flex-col gap-22">
        <Card title={t("chart.prescriptions")}>
          {chart.rxs.length === 0 ? <Helper>{t("chart.rx_none")}</Helper> : (
            <ul className={list}>{chart.rxs.map((r) => (
              <li key={r.id} className={rowCls}>
                <span><span className="font-num font-medium">{r.number ?? "-"}</span> <span className="text-dim-2">{r.items.filter((i) => i.action === "start").map((i) => i.name).join(", ")}</span></span>
                <span className="flex items-center gap-8"><Badge tone={r.status === "signed" ? "confirmed" : r.status === "voided" ? "danger" : "draft"}>{t(`rx.status.${r.status}`)}</Badge>
                  {r.status !== "draft" && <Button variant="ghost" onClick={() => openFile(`/api/prescriptions/${r.id}/pdf`).catch((x) => setActionError(err(x)))}>{t("chart.open_pdf")}</Button>}</span>
              </li>))}</ul>)}
        </Card>
        {chart.visits.length === 0 ? <EmptyState message={t("chart.visits_empty")} /> : chart.visits.map((v) => (
          <Card key={v.id} title={v.number ?? new Date(v.created_at).toLocaleDateString()} meta={v.machine_translated ? <Badge tone="draft">{t("chart.machine_translated")}</Badge> : undefined}>
            <ul className="m-0 list-disc pl-18 text-body-s leading-[1.5]">{v.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </Card>))}
      </div>),
    documents: (
      <Card title={t("chart.documents")}>
        {chart.docs.length === 0 ? none : (
          <ul className={list}>{chart.docs.map((d) => (
            <li key={d.id} className={rowCls}><span className="inline-flex min-w-0 items-center gap-10"><Icon name="consult" size={15} /><span className="truncate">{d.filename}</span></span>
              <span className="flex items-center gap-8"><Badge tone={d.status === "failed" ? "danger" : d.status === "processed" ? "confirmed" : "draft"}>{t(`chart.doc.status.${d.status}`)}</Badge>
                {d.note && <span className="max-w-[16rem] truncate text-caption text-dim-2" title={d.note}>{d.note}</span>}</span></li>))}</ul>)}
      </Card>),
    careplan: (
      <Card title={t("chart.tab.careplan")}>
        {chart.care.length === 0 ? <Helper>{t("chart.careplan_empty")}</Helper> : (
          <ul className={list}>{chart.care.map((c) => (
            <li key={c.id} className={rowCls}><span>{c.text}</span>
              <span className="flex items-center gap-8">{c.due_on && <span className="font-num text-caption text-dim-2">{new Date(c.due_on).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}</span>}<Badge tone={c.status === "done" || c.status === "received" ? "confirmed" : "draft"}>{c.status}</Badge></span></li>))}</ul>)}
      </Card>),
  };

  return (
    <div>
      <RiskStrip allergies={chart.allergies} meds={chart.meds} conditions={chart.conditions} areas={chart.areas} allergiesKnown />
      <Link href="/desk" className="inline-flex items-center gap-6 rounded-xs font-sans text-caption text-dim-2 underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-ink"><Icon name="chevronLeft" size={13} />{t("chart.back")}</Link>
      <div className="mb-22 mt-10 flex flex-wrap items-start justify-between gap-14">
        <div className="flex items-center gap-14">
          <Avatar name={p.name ?? "?"} seed={id} age={a} size={64} />
          <div>
          <h1 className="m-0 font-serif text-h2 sm:text-h1">{p.name ?? "?"}</h1>
          <p className="m-0 mt-8 font-num text-micro uppercase tracking-micro text-dim">{[a !== null ? t("chart.age", { age: a }) : null, p.sex, p.blood_group].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-10"><Button variant="ghost" onClick={() => setSending(true)}>{t("update.action")}</Button>
        <Button disabled={starting} onClick={() => void startConsult(id)}>{t("chart.start_consult")}</Button></div>
      </div>
      {startDialog}
      <SendUpdateModal open={sending} patientId={id} patientName={p.name} onClose={() => setSending(false)} onSent={() => { setMsgKey((k) => k + 1); setTab("monitoring"); }} />
      {actionError && <div className="mb-22"><ErrorNote message={actionError} /></div>}
      <div role="tablist" aria-label={p.name ?? ""} className="mb-22 flex gap-6 overflow-x-auto rounded-pill border-panel border-ink p-2 sm:inline-flex">
        {TABS.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={cn("whitespace-nowrap rounded-pill px-18 py-8 font-sans text-body-s transition-colors duration-hover ease-out", tab === x ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>{t(`chart.tab.${x}`)}</button>))}
      </div>
      <div key={tab} role="tabpanel" className="reveal-in">{tabNode[tab]}</div>
    </div>
  );
}
