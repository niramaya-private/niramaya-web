"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, openFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad, type Referral, type ReferralPacket } from "@/lib/care";
import { useT } from "@/i18n";
import { Badge, Button, ErrorNote, Loading, StateBadge } from "@/components/ui";
import { Field } from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { Notice, PageHeader, PageShell, Panel, PanelHeader, Stack } from "@/components/app/primitives";
import { Fact, useWhen } from "@/components/care/parts";
import { RefStatus, UrgencyChip } from "../_components/parts";

export default function ReferralPage() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const { user } = useAuth();
  const when = useWhen();
  const { data: r, error, code, reload } = useLoad<Referral>(`/api/referrals/${id}`);
  const [mode, setMode] = useState<"decline" | "complete" | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error) return <PageShell width="reading"><PageHeader back={{ href: "/referrals", label: t("chart.back") }} title={t("nav.referrals")} /><ErrorNote message={code === "REFERRAL_NOT_FOUND" ? t("care.ref.not_found") : error} onRetry={code === "REFERRAL_NOT_FOUND" ? undefined : reload} /></PageShell>;
  if (!r) return <PageShell width="reading"><Loading /></PageShell>;

  const isSender = r.from_doctor.id === user?.id;
  const isReceiver = r.to.kind === "doctor" && r.to.id === user?.id;
  const live = r.status === "patient_accepted" || r.status === "doctor_accepted";
  const canWithdraw = isSender && (r.status === "sent" || live);

  async function act(path: string, body?: unknown) {
    setBusy(true); setActionError(null);
    try { await api(`/api/referrals/${id}/${path}`, { body: body ?? {} }); setMode(null); setText(""); await reload(); }
    catch (x) { setActionError(err(x)); } finally { setBusy(false); }
  }
  const letter = (lang: "en" | "hi") => openFile(`/api/referrals/${id}/letter.pdf?lang=${lang}`).catch((x) => setActionError(err(x)));
  const needText = mode === "complete" ? text.trim().length >= 3 : true;

  return (
    <PageShell width="reading">
      <PageHeader back={{ href: "/referrals", label: t("nav.referrals") }} title={r.patient?.name ?? t("chart.state.unknown")}
        actions={<><RefStatus status={r.status} /><UrgencyChip urgency={r.urgency} /></>} />
      <Stack>
        <Panel>
          <div className="grid grid-cols-2 gap-16">
            <Fact label={t("care.ref.from_label")}>{r.from_doctor.name}</Fact>
            <Fact label={t("care.ref.to_label")}>{r.to.name}{r.to.kind === "external" ? ` · ${[r.to.specialty, r.to.contact].filter(Boolean).join(" · ")}` : ""}</Fact>
            <Fact label={t("care.ref.reason")}>{r.reason}</Fact>
            <Fact label={t("care.ref.created")}>{when(r.created_at)}</Fact>
            {r.grant_expires_at && <Fact label={t("care.ref.access_until")}>{when(r.grant_expires_at)}</Fact>}
            {r.status === "sent" && <Fact label={t("care.ref.offer_until")}>{when(r.offer_expires_at)}</Fact>}
          </div>
          <div className="mt-24 flex flex-col gap-8">
            <div className="flex items-center justify-between gap-12"><h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.ref.note")}</h3><StateBadge state="confirmed" /></div>
            <p className="m-0 whitespace-pre-wrap break-words font-sans text-body-s text-ink">{r.note}</p>
          </div>
          {r.attachments.length > 0 && (
            <div className="mt-24 flex flex-col gap-8">
              <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.ref.attachments")}</h3>
              <ul className="m-0 flex list-none flex-wrap gap-8 p-0">{r.attachments.map((a, i) => <li key={i}><Badge tone="neutral">{a.label === t(`care.ref.att.${a.type}`) ? a.label : `${t(`care.ref.att.${a.type}`)}: ${a.label}`}</Badge></li>)}</ul>
            </div>
          )}
          {r.decline_reason && <div className="mt-24"><Fact label={t("care.ref.decline_reason")}>{r.decline_reason}</Fact></div>}
          {r.reply && (
            <div className="mt-24 flex flex-col gap-8">
              <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.ref.reply")}</h3>
              <p className="m-0 whitespace-pre-wrap break-words font-sans text-body-s text-ink">{r.reply.text}</p>
              <span className="font-sans text-caption text-dim-2">{when(r.reply.at)}</span>
            </div>
          )}
        </Panel>

        {(isSender || isReceiver) && (
          <Panel>
            <PanelHeader title={t("care.ref.actions")} />
            {actionError && <div className="mb-16"><Notice title={actionError} /></div>}
            {mode && (
              <div className="mb-16 flex flex-col gap-12">
                <Field id="ref-text" label={mode === "complete" ? t("care.ref.reply_letter") : t("care.ref.decline_reason")}>
                  <Textarea id="ref-text" rows={5} maxLength={mode === "complete" ? 3000 : 300} value={text} onChange={(e) => setText(e.target.value)} />
                </Field>
                <div className="flex gap-12">
                  <Button disabled={busy || !needText} onClick={() => act(mode, mode === "complete" ? { reply_text: text.trim() } : { reason: text.trim() || undefined })}>{mode === "complete" ? t("care.ref.complete") : t("care.decline")}</Button>
                  <Button variant="ghost" onClick={() => { setMode(null); setActionError(null); }}>{t("common.cancel")}</Button>
                </div>
              </div>
            )}
            {!mode && (
              <div className="flex flex-wrap gap-12">
                {isReceiver && r.status === "patient_accepted" && <><Button disabled={busy} onClick={() => act("accept")}>{t("care.ref.accept")}</Button><Button variant="ghost" onClick={() => setMode("decline")}>{t("care.decline")}</Button></>}
                {isReceiver && r.status === "doctor_accepted" && <Button onClick={() => setMode("complete")}>{t("care.ref.complete")}</Button>}
                {canWithdraw && <Button variant="ghost" disabled={busy} onClick={() => act("withdraw")}>{t("care.ref.withdraw")}</Button>}
                <Button variant="ghost" onClick={() => letter("en")}>{t("care.ref.letter_en")}</Button>
                <Button variant="ghost" onClick={() => letter("hi")}>{t("care.ref.letter_hi")}</Button>
              </div>
            )}
          </Panel>
        )}

        {isReceiver && live && <Packet id={id} />}

        <Panel>
          <PanelHeader title={t("care.ref.events")} />
          <ol className="m-0 flex list-none flex-col gap-8 p-0">
            {r.events.map((e, i) => (
              <li key={i} className="flex items-center justify-between gap-12 font-sans text-body-s text-ink">
                <span>{t(`care.ref.status.${e.status}`)} · {t(`care.ref.role.${e.role}`)}</span>
                <span className="text-caption text-dim-2">{when(e.at)}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </Stack>
    </PageShell>
  );
}

function Packet({ id }: { id: string }) {
  const { t, err } = useT();
  const { data: p, error, code, reload } = useLoad<ReferralPacket>(`/api/referrals/${id}/packet`);
  const [fileError, setFileError] = useState<string | null>(null);
  if (error) return <Panel><PanelHeader title={t("care.ref.packet")} /><ErrorNote message={error} onRetry={code === "CONSENT_REQUIRED" ? undefined : reload} /></Panel>;
  if (!p) return <Panel><PanelHeader title={t("care.ref.packet")} /><Loading /></Panel>;
  const gone = (label: string) => <span className="font-sans text-body-s text-dim-2">{label} · {t("care.ref.unavailable")}</span>;
  const row = "flex flex-wrap items-center justify-between gap-12 border-b border-rule py-12 font-sans text-body-s last:border-b-0";
  return (
    <Panel>
      <PanelHeader title={t("care.ref.packet")} meta={[p.patient.name, p.patient.age != null ? t("chart.age", { age: p.patient.age }) : null, p.patient.sex].filter(Boolean).join(" · ")} />
      {fileError && <div className="mb-16"><Notice title={fileError} /></div>}
      <div className="flex flex-col gap-24">
        <section>
          <h3 className="m-0 mb-8 font-sans text-body-s font-semibold text-ink">{t("care.ref.att.lab")}</h3>
          {p.labs.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.ref.none")}</p> : (
            <ul className="m-0 list-none p-0">{p.labs.map((l, i) => (
              <li key={i} className={row}>
                {"unavailable" in l && l.unavailable ? gone(l.label) : (<>
                  <span className="font-semibold text-ink">{l.analyte} <span className="font-normal">{l.value} {l.unit}</span></span>
                  <span className="flex items-center gap-8"><Badge tone={l.flag === "unknown" ? "unknown" : l.flag === "normal" ? "neutral" : "check"}>{t(`chart.flag.${l.flag}`)}</Badge><StateBadge state="confirmed" /></span>
                </>)}
              </li>))}</ul>)}
        </section>
        <section>
          <h3 className="m-0 mb-8 font-sans text-body-s font-semibold text-ink">{t("care.ref.att.prescription")}</h3>
          {p.prescriptions.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.ref.none")}</p> : (
            <ul className="m-0 list-none p-0">{p.prescriptions.map((x, i) => (
              <li key={i} className={row}>
                {"unavailable" in x && x.unavailable ? gone(x.label) : (<>
                  <span className="min-w-0"><span className="font-semibold text-ink">{x.number ?? "–"}</span><span className="block break-words text-caption text-dim-2">{x.items.filter((m) => m.action === "start").map((m) => `${m.name}${m.dose_text ? ` ${m.dose_text}` : ""}`).join(", ")}</span></span>
                  <StateBadge state="confirmed" />
                </>)}
              </li>))}</ul>)}
        </section>
        <section>
          <h3 className="m-0 mb-8 font-sans text-body-s font-semibold text-ink">{t("care.ref.att.document")}</h3>
          {p.documents.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.ref.none")}</p> : (
            <ul className="m-0 list-none p-0">{p.documents.map((d, i) => (
              <li key={i} className={row}>
                {"unavailable" in d && d.unavailable ? gone(d.label) : (<>
                  <span className="min-w-0 truncate text-ink">{d.filename}</span>
                  <Button size="xs" variant="ghost" onClick={() => openFile(`/api/referrals/${id}/documents/${d.id}/file`).catch((x) => setFileError(err(x)))}>{t("care.ref.open")}</Button>
                </>)}
              </li>))}</ul>)}
        </section>
        {p.summary && (
          <section>
            <div className="mb-8 flex items-center justify-between gap-12"><h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.ref.att.summary")}</h3><StateBadge state="confirmed" /></div>
            <ul className="m-0 list-disc pl-16 font-sans text-body-s leading-normal text-ink">{p.summary.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </section>
        )}
      </div>
    </Panel>
  );
}
