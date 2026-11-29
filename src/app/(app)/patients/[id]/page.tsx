"use client";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCoalesced, useLiveEvents } from "@/lib/live";
import { useStartConsult } from "@/lib/use-start-consult";
import { api, ApiError } from "@/lib/api";
import type { Allergy, Vax, BodyArea, CareItem, Condition, Doc, DoctorPatient, Lab, Medication, PatientProfile, Rx, VisitSummary, VitalSummary } from "@/lib/types";
import { useT } from "@/i18n";
import { ConsentRequired, ErrorNote, Loading } from "@/components/ui";
import { PageShell, PillTabs } from "@/components/app/primitives";
import { useAgentScope } from "@/components/agent/scope";
import { SendUpdateModal } from "@/components/SendUpdate";
import { CarePlanTab } from "./_components/CarePlanTab";
import { CheckinTab } from "./_components/CheckinTab";
import { TasksTab } from "./_components/TasksTab";
import { ChartHeader } from "./_components/Header";
import { MedicinesTab } from "./_components/MedicinesTab";
import { MessagesTab } from "./_components/MessagesTab";
import { MonitoringPanel } from "./_components/MonitoringPanel";
import { Overview } from "./_components/Overview";
import { RecordsTab } from "./_components/RecordsTab";

const TABS = ["overview", "medicines", "records", "careplan", "monitoring", "messages", "checkin", "tasks"] as const;
type Tab = (typeof TABS)[number];
const TAB_ICON = { overview: "overview", medicines: "card", records: "consult", careplan: "flag", monitoring: "insights", messages: "bell", checkin: "clock", tasks: "check" } as const;

interface Chart {
  profile: PatientProfile; allergies: Allergy[]; conditions: Condition[]; meds: Medication[];
  vitals: VitalSummary[]; labs: Lab[]; docs: Doc[]; rxs: Rx[]; areas: BodyArea[]; care: CareItem[]; visits: VisitSummary[]; vax: Vax[];
}

function age(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob), n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

export default function PatientPage() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const { start: startConsult, busy: starting, dialog: startDialog, error: startError } = useStartConsult();
  const [chart, setChart] = useState<Chart | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const wanted = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>((TABS as readonly string[]).includes(wanted ?? "") ? (wanted as Tab) : "overview");
  const [sending, setSending] = useState(false);
  const [msgKey, setMsgKey] = useState(0);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [canWrite, setCanWrite] = useState(true); // the API still decides; this only stops offering actions the grant cannot do

  const load = useCallback(async () => {
    setError(null);
    try {
      const get = <T,>(p: string) => api<T>(`/api/patients/${id}${p}`).then((r) => r.data);
      // Ask for the profile alone first. If consent is missing this is one denied (and audited) request, not ten.
      const profile = await get<PatientProfile>("");
      const [allergies, conditions, meds, vitals, labs, docs, rxs, areas, plan, visits, vax] = await Promise.all([
        get<Allergy[]>("/allergies"), get<Condition[]>("/conditions"),
        get<Medication[]>("/medications?status=active"), get<VitalSummary[]>("/vitals/summary"),
        get<Lab[]>("/labs"), get<Doc[]>("/documents"), get<Rx[]>("/prescriptions"),
        get<BodyArea[]>("/body-areas"), get<{ items: CareItem[] }>("/care-plan"), get<VisitSummary[]>("/visit-summaries"), get<Vax[]>("/vaccinations")]);
      setChart({ profile, allergies, conditions, meds, vitals, labs, docs, rxs, areas, care: plan.items, visits, vax });
      setConsent(false);
    } catch (x) {
      if (x instanceof ApiError && x.code === "CONSENT_REQUIRED") { setConsent(true); setChart(null); } else setError(err(x));
    }
  }, [id, err]);
  useEffect(() => { load(); }, [load]);
  // What this patient sends lands on the chart as it happens: one refetch after a burst of frames about them.
  const [liveKey, setLiveKey] = useState(0);
  const refresh = useCoalesced(() => { void load(); setLiveKey((k) => k + 1); }, 300);
  useLiveEvents((e) => {
    const mine = (e.data as { patient_id?: string }).patient_id === id;
    if (e.type === "resync" || (mine && ["document.new", "results.ready", "vitals.abnormal", "dose.summary", "vaccination.new", "checkin.new", "task.update", "refill.update", "appointment.update", "prescription.update"].includes(e.type))) refresh();
  });
  useEffect(() => {
    api<{ id: string; patient_id: string }[]>("/api/consults?status=active").then((r) => setResumeId(r.data.find((c) => c.patient_id === id)?.id ?? null)).catch(() => setResumeId(null));
  }, [id]);

  useEffect(() => {
    api<DoctorPatient[]>("/api/doctor/patients").then((r) => { const g = r.data.find((x) => x.id === id); if (g) setCanWrite(g.scopes.includes("write")); }).catch(() => undefined);
  }, [id]);

  async function review(labId: string, action: "confirm" | "discard") {
    setActionError(null);
    try { await api(`/api/labs/${labId}/${action}`, { method: "POST" }); await load(); }
    catch (x) { setActionError(err(x)); if (x instanceof ApiError && x.code === "LAB_ALREADY_REVIEWED") await load(); }
  }

  async function confirmVax(vaxId: string) {
    setActionError(null);
    try { await api(`/api/patients/${id}/vaccinations/${vaxId}/confirm`, { method: "POST" }); await load(); }
    catch (x) { setActionError(err(x)); }
  }

  async function voidRx(rxId: string, reason: string) {
    setActionError(null);
    try { await api(`/api/prescriptions/${rxId}/void`, { method: "POST", body: { reason } }); await load(); }
    catch (x) { setActionError(err(x)); }
  }

  useAgentScope(chart ? { patient_id: id, label: chart.profile.name ?? undefined } : { patient_id: id });

  if (consent) return <PageShell width="reading"><ConsentRequired patientId={id} onOpened={load} /></PageShell>;
  if (error) return <PageShell><ErrorNote message={error} onRetry={load} /></PageShell>;
  if (!chart) return <PageShell><Loading /></PageShell>;
  const { profile: p } = chart;
  const a = age(p.date_of_birth);
  const waiting = chart.labs.filter((l) => l.status === "draft").length + chart.vax.filter((v) => v.status === "draft").length;
  const counts: Partial<Record<Tab, number>> = { medicines: chart.meds.length, records: chart.labs.length + chart.rxs.length + chart.docs.length, careplan: chart.care.length };

  const body: Record<Tab, React.ReactNode> = {
    overview: <Overview id={id} allergies={chart.allergies} conditions={chart.conditions} meds={chart.meds} areas={chart.areas} vitals={chart.vitals} care={chart.care} labs={chart.labs} go={(x) => setTab(x as Tab)} />,
    medicines: <MedicinesTab id={id} meds={chart.meds} />,
    records: <RecordsTab vax={chart.vax} onConfirmVax={confirmVax} labs={chart.labs} rxs={chart.rxs} visits={chart.visits} docs={chart.docs} canWrite={canWrite} review={review} onVoid={voidRx} onError={(x) => setActionError(err(x))} />,
    careplan: <CarePlanTab care={chart.care} />,
    monitoring: <MonitoringPanel id={id} liveKey={liveKey} />,
    messages: <MessagesTab patientId={id} refreshKey={msgKey} />,
    checkin: <CheckinTab patientId={id} />,
    tasks: <TasksTab patientId={id} canWrite={canWrite} />,
  };

  const tabs = (
    <PillTabs label={p.name ?? ""} value={tab} onChange={setTab}
      items={TABS.map((x) => ({ value: x, label: t(`chart.tab.${x}`), icon: TAB_ICON[x], count: x === "records" && waiting > 0 ? waiting : counts[x], attention: x === "records" && waiting > 0 }))} />
  );

  return (
    <PageShell>
      <ChartHeader id={id} p={p} age={a} allergies={chart.allergies} meds={chart.meds} conditions={chart.conditions} resumeId={resumeId} canWrite={canWrite} starting={starting} onStart={() => void startConsult(id)} onSend={() => setSending(true)} tabs={tabs} />
      {startDialog}
      {startError && <div className="mb-24"><ErrorNote message={startError} /></div>}
      <SendUpdateModal open={sending} patientId={id} patientName={p.name} onClose={() => setSending(false)} onSent={() => { setMsgKey((k) => k + 1); setTab("messages"); }} />
      {actionError && <div className="mb-24"><ErrorNote message={actionError} /></div>}
      <div key={tab} role="tabpanel" className="reveal-in min-w-0">{body[tab]}</div>
    </PageShell>
  );
}
