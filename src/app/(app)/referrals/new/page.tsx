"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad, type DraftNote, type Referral } from "@/lib/care";
import { useT } from "@/i18n";
import type { Doc, Lab, Rx } from "@/lib/types";
import { Badge, Button, ErrorNote, StateBadge } from "@/components/ui";
import { Field, Segmented, Select } from "@/components/app/form";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { Notice, PageHeader, PageShell, Panel, PanelHeader, Stack } from "@/components/app/primitives";

interface RosterLite { patient_id: string; name: string | null; access: { active: boolean } }
interface Att { type: "lab" | "prescription" | "document" | "summary"; id?: string }

function NewReferral() {
  const { t, err } = useT();
  const { user } = useAuth();
  const router = useRouter();
  const fromChart = useSearchParams().get("patient") ?? "";
  const [pid, setPid] = useState(fromChart);
  const roster = useLoad<RosterLite[]>(fromChart ? null : "/api/doctor/roster");
  const doctors = useLoad<{ id: string; name: string }[]>("/api/doctors");
  const labs = useLoad<Lab[]>(pid ? `/api/patients/${pid}/labs` : null);
  const rxs = useLoad<Rx[]>(pid ? `/api/patients/${pid}/prescriptions` : null);
  const docs = useLoad<Doc[]>(pid ? `/api/patients/${pid}/documents` : null);
  const profile = useLoad<{ name: string | null }>(fromChart ? `/api/patients/${fromChart}` : null);

  const [kind, setKind] = useState<"doctor" | "external">("doctor");
  const [toDoctor, setToDoctor] = useState("");
  const [ext, setExt] = useState({ name: "", specialty: "", contact: "" });
  const [reason, setReason] = useState("");
  const [urgency, setUrgency] = useState<"routine" | "soon" | "urgent">("routine");
  const [days, setDays] = useState("30");
  const [note, setNote] = useState("");
  const [machine, setMachine] = useState<DraftNote | null>(null);
  const [noteOk, setNoteOk] = useState(false);
  const [picked, setPicked] = useState<Att[]>([]);
  const [summaryOk, setSummaryOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const has = (a: Att) => picked.some((p) => p.type === a.type && p.id === a.id);
  const toggle = (a: Att) => setPicked((p) => (has(a) ? p.filter((x) => !(x.type === a.type && x.id === a.id)) : [...p, a]));
  const summaryOn = picked.some((p) => p.type === "summary");

  async function draft() {
    setDrafting(true); setError(null);
    try { const { data } = await api<DraftNote>("/api/referrals/draft-note", { body: { patient_id: pid } }); setMachine(data); setNote(data.text); setNoteOk(false); }
    catch (x) { setError(err(x)); } finally { setDrafting(false); }
  }

  const targetOk = kind === "doctor" ? !!toDoctor : ext.name.trim().length > 0;
  const noteReady = note.trim().length >= 3 && (!machine || noteOk);
  const ready = !!pid && targetOk && reason.trim().length >= 3 && noteReady && (!summaryOn || summaryOk);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await api<Referral>("/api/referrals", { body: {
        patient_id: pid, ...(kind === "doctor" ? { to_doctor_id: toDoctor } : { external: { name: ext.name.trim(), specialty: ext.specialty.trim() || undefined, contact: ext.contact.trim() || undefined } }),
        reason: reason.trim(), urgency, note: note.trim(), note_machine_drafted: !!machine, note_confirmed: machine ? noteOk : undefined,
        attachments: picked, summary_confirmed: summaryOn ? summaryOk : undefined, access_days: Number(days) || 30,
      } });
      router.push(`/referrals/${data.id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  const check = "flex items-center gap-12 font-sans text-body-s text-ink";
  const patientName = profile.data?.name ?? roster.data?.find((r) => r.patient_id === pid)?.name ?? null;

  return (
    <PageShell width="reading">
      <PageHeader back={{ href: fromChart ? `/patients/${fromChart}` : "/referrals", label: fromChart ? (patientName ?? t("nav.patients_short")) : t("nav.referrals") }} title={t("care.ref.new")} />
      <form onSubmit={submit}>
        <Stack>
          <Panel>
            <div className="flex flex-col gap-16">
              {!fromChart ? (
                <Field id="ref-patient" label={t("care.field.patient")}>
                  <Select id="ref-patient" value={pid} onChange={(e) => { setPid(e.target.value); setPicked([]); setMachine(null); }}>
                    <option value="">{t("care.field.choose")}</option>
                    {(roster.data ?? []).filter((r) => r.access.active).map((r) => <option key={r.patient_id} value={r.patient_id}>{r.name ?? "?"}</option>)}
                  </Select>
                </Field>
              ) : <p className="m-0 font-sans text-body font-semibold text-ink">{patientName ?? "?"}</p>}
              <Segmented name="ref-kind" ariaLabel={t("care.ref.recipient")} value={kind} onChange={setKind} className="self-start" options={[{ value: "doctor", label: t("care.ref.kind.doctor") }, { value: "external", label: t("care.ref.kind.external") }]} />
              {kind === "doctor" ? (
                <Field id="ref-doctor" label={t("care.ref.to_label")}>
                  <Select id="ref-doctor" value={toDoctor} onChange={(e) => setToDoctor(e.target.value)}>
                    <option value="">{t("care.field.choose")}</option>
                    {(doctors.data ?? []).filter((d) => d.id !== user?.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                </Field>
              ) : (
                <div className="grid grid-cols-3 gap-16">
                  <Field id="ext-name" label={t("care.ref.ext.name")}><Input id="ext-name" maxLength={120} value={ext.name} onChange={(e) => setExt({ ...ext, name: e.target.value })} /></Field>
                  <Field id="ext-spec" label={t("care.ref.ext.specialty")}><Input id="ext-spec" maxLength={120} value={ext.specialty} onChange={(e) => setExt({ ...ext, specialty: e.target.value })} /></Field>
                  <Field id="ext-contact" label={t("care.ref.ext.contact")}><Input id="ext-contact" maxLength={200} value={ext.contact} onChange={(e) => setExt({ ...ext, contact: e.target.value })} /></Field>
                </div>
              )}
              <Field id="ref-reason" label={t("care.ref.reason")}><Input id="ref-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-16">
                <Field id="ref-urgency" label={t("care.ref.urgency")}>
                  <Select id="ref-urgency" value={urgency} onChange={(e) => setUrgency(e.target.value as typeof urgency)}>
                    {(["routine", "soon", "urgent"] as const).map((u) => <option key={u} value={u}>{t(`care.ref.urgency.${u}`)}</option>)}
                  </Select>
                </Field>
                <Field id="ref-days" label={t("care.ref.days")}><Input id="ref-days" type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} /></Field>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title={t("care.ref.note")}>
              <div className="flex items-center gap-8">
                {machine && <StateBadge state={noteOk ? "confirmed" : "draft"} />}
                <Button type="button" size="xs" variant="ghost" disabled={!pid || drafting} onClick={draft}>{t("care.ref.draft_note")}</Button>
              </div>
            </PanelHeader>
            <div className="flex flex-col gap-16">
              <Textarea aria-label={t("care.ref.note")} rows={8} maxLength={2000} value={note} onChange={(e) => { setNote(e.target.value); if (machine) setNoteOk(false); }} />
              {machine && machine.citations.length > 0 && (
                <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("care.cite")}>{machine.citations.map((c) => <li key={c.n}><Badge tone="neutral">[{c.n}] {c.label}</Badge></li>)}</ul>
              )}
              {machine && <label className={check}><input type="checkbox" className="size-16" checked={noteOk} onChange={(e) => setNoteOk(e.target.checked)} />{t("care.ref.note_confirm")}</label>}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title={t("care.ref.attachments")} />
            {!pid ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.ref.pick_patient")}</p> : (
              <div className="flex max-h-[360px] flex-col gap-12 overflow-y-auto pr-8">
                <label className={check}><input type="checkbox" className="size-16" checked={summaryOn} onChange={() => toggle({ type: "summary" })} />{t("care.ref.att.summary")}</label>
                {summaryOn && <label className={`${check} pl-28`}><input type="checkbox" className="size-16" checked={summaryOk} onChange={(e) => setSummaryOk(e.target.checked)} />{t("care.ref.summary_confirm")}</label>}
                {(labs.data ?? []).map((l) => (
                  <label key={l.id} className={check}>
                    <input type="checkbox" className="size-16" disabled={l.status !== "confirmed"} checked={has({ type: "lab", id: l.id })} onChange={() => toggle({ type: "lab", id: l.id })} />
                    <span className="min-w-0 flex-1 break-words">{l.analyte} {l.value} {l.unit}</span>
                    <StateBadge state={l.status === "confirmed" ? "confirmed" : "draft"} />
                  </label>
                ))}
                {(rxs.data ?? []).map((r) => (
                  <label key={r.id} className={check}>
                    <input type="checkbox" className="size-16" disabled={r.status !== "signed"} checked={has({ type: "prescription", id: r.id })} onChange={() => toggle({ type: "prescription", id: r.id })} />
                    <span className="min-w-0 flex-1 break-words">{r.number ?? "–"} {r.items.filter((i) => i.action === "start").map((i) => i.name).join(", ")}</span>
                    <Badge tone={r.status === "signed" ? "confirmed" : r.status === "voided" ? "danger" : "draft"}>{t(`rx.status.${r.status}`)}</Badge>
                  </label>
                ))}
                {(docs.data ?? []).map((d) => (
                  <label key={d.id} className={check}>
                    <input type="checkbox" className="size-16" checked={has({ type: "document", id: d.id })} onChange={() => toggle({ type: "document", id: d.id })} />
                    <span className="min-w-0 flex-1 truncate">{d.filename}</span>
                  </label>
                ))}
              </div>
            )}
          </Panel>

          {error && <Notice title={error} />}
          {(doctors.error || labs.error) && <ErrorNote message={(doctors.error || labs.error) as string} />}
          <div className="flex justify-end"><Button type="submit" disabled={busy || !ready}>{t("care.ref.send")}</Button></div>
        </Stack>
      </form>
    </PageShell>
  );
}

export default function NewReferralPage() {
  return <Suspense fallback={null}><NewReferral /></Suspense>;
}
