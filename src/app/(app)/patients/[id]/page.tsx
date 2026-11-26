"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useStartConsult } from "@/lib/use-start-consult";
import { api, ApiError } from "@/lib/api";
import type { Allergy, BodyArea, CareItem, Condition, Doc, Lab, Medication, PatientProfile, Rx, VisitSummary, VitalSummary } from "@/lib/types";
import { useT } from "@/i18n";
import { ConsentRequired, ErrorNote, Loading } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { cn } from "@/lib/utils";
import { SendUpdateModal } from "@/components/SendUpdate";
import { CarePlanTab } from "./_components/CarePlanTab";
import { ChartHeader } from "./_components/Header";
import { MedicinesTab } from "./_components/MedicinesTab";
import { MessagesTab } from "./_components/MessagesTab";
import { MonitoringPanel } from "./_components/MonitoringPanel";
import { Overview } from "./_components/Overview";
import { RecordsTab } from "./_components/RecordsTab";

const TABS = ["overview", "medicines", "records", "careplan", "monitoring", "messages"] as const;
type Tab = (typeof TABS)[number];
const TAB_ICON = { overview: "overview", medicines: "card", records: "consult", careplan: "flag", monitoring: "insights", messages: "bell" } as const;

interface Chart {
  profile: PatientProfile; allergies: Allergy[]; conditions: Condition[]; meds: Medication[];
  vitals: VitalSummary[]; labs: Lab[]; docs: Doc[]; rxs: Rx[]; areas: BodyArea[]; care: CareItem[]; visits: VisitSummary[];
}

function age(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob), n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

export default function PatientPage() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const { start: startConsult, busy: starting, dialog: startDialog } = useStartConsult();
  const [chart, setChart] = useState<Chart | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const wanted = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>((TABS as readonly string[]).includes(wanted ?? "") ? (wanted as Tab) : "overview");
  const [sending, setSending] = useState(false);
  const [msgKey, setMsgKey] = useState(0);
  const [resumeId, setResumeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const get = <T,>(p: string) => api<T>(`/api/patients/${id}${p}`).then((r) => r.data);
      // Ask for the profile alone first. If consent is missing this is one denied (and audited) request, not ten.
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
  useEffect(() => {
    api<{ id: string; patient_id: string }[]>("/api/consults?status=active").then((r) => setResumeId(r.data.find((c) => c.patient_id === id)?.id ?? null)).catch(() => setResumeId(null));
  }, [id]);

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
  const waiting = chart.labs.filter((l) => l.status === "draft").length;
  const counts: Partial<Record<Tab, number>> = { medicines: chart.meds.length, records: chart.labs.length + chart.rxs.length + chart.docs.length, careplan: chart.care.length };

  const body: Record<Tab, React.ReactNode> = {
    overview: <Overview id={id} allergies={chart.allergies} conditions={chart.conditions} meds={chart.meds} areas={chart.areas} vitals={chart.vitals} care={chart.care} labs={chart.labs} go={(x) => setTab(x as Tab)} />,
    medicines: <MedicinesTab id={id} meds={chart.meds} />,
    records: <RecordsTab labs={chart.labs} rxs={chart.rxs} visits={chart.visits} docs={chart.docs} review={review} onError={(x) => setActionError(err(x))} />,
    careplan: <CarePlanTab care={chart.care} />,
    monitoring: <MonitoringPanel id={id} />,
    messages: <MessagesTab patientId={id} refreshKey={msgKey} />,
  };

  return (
    <div className="mx-auto w-full max-w-[1360px]">
      <Link href="/patients" className="mb-10 inline-flex items-center gap-6 rounded-xs font-sans text-caption text-dim-2 underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-ink"><Icon name="chevronLeft" size={13} />{t("chart.back")}</Link>
      <ChartHeader id={id} p={p} age={a} allergies={chart.allergies} meds={chart.meds} conditions={chart.conditions} resumeId={resumeId} starting={starting} onStart={() => void startConsult(id)} onSend={() => setSending(true)} />
      {startDialog}
      <SendUpdateModal open={sending} patientId={id} patientName={p.name} onClose={() => setSending(false)} onSent={() => { setMsgKey((k) => k + 1); setTab("messages"); }} />
      {actionError && <div className="mb-18"><ErrorNote message={actionError} /></div>}
      <div className="grid gap-22 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label={p.name ?? ""} className="lg:sticky lg:top-0 lg:self-start">
          <ul role="tablist" aria-orientation="vertical" className="m-0 flex list-none gap-4 p-0 lg:flex-col">
            {TABS.map((x) => (
              <li key={x}>
                <button role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
                  className={cn("flex w-full items-center gap-10 rounded-pill px-14 py-10 text-left font-sans text-body-s transition-colors duration-hover ease-out", tab === x ? "bg-ink font-semibold text-bg" : "bg-transparent text-ink hover:bg-ink-wash")}>
                  <Icon name={TAB_ICON[x]} size={16} className="flex-none" />
                  <span className="min-w-0 flex-1 truncate">{t(`chart.tab.${x}`)}</span>
                  {x === "records" && waiting > 0 ? <span className={cn("rounded-pill px-8 text-[12px] font-semibold", tab === x ? "bg-mint text-on-bucket" : "sev-check border-hair")}>{waiting}</span>
                    : counts[x] ? <span className={cn("text-caption", tab === x ? "opacity-70" : "text-dim-2")}>{counts[x]}</span> : null}
                </button>
              </li>))}
          </ul>
        </nav>
        <div key={tab} role="tabpanel" className="reveal-in min-w-0">{body[tab]}</div>
      </div>
    </div>
  );
}
