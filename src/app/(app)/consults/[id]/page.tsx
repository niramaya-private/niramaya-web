"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { LiveFeed } from "@/lib/ws";
import type { Consult, DraftData } from "@/lib/types";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, Button, ConsentRequired, ErrorNote, Loading } from "@/components/ui";
import { DraftPanel } from "@/components/consult/DraftPanel";
import { RxPanel } from "@/components/consult/RxPanel";
import { Transcript } from "@/components/consult/Transcript";
import { ProcedurePanel } from "@/components/consult/ProcedurePanel";

function ConsultScreen() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const [c, setC] = useState<Consult | null>(null);
  const [noConsent, setNoConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [procBlocked, setProcBlocked] = useState(false);

  const load = useCallback(async () => {
    try { setC((await api<Consult>(`/api/consults/${id}`)).data); setNoConsent(false); }
    catch (x) { if (x instanceof ApiError && x.code === "CONSENT_REQUIRED") setNoConsent(true); else setError(err(x)); }
  }, [id, err]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => { // live lines and draft updates for this consult
    const feed = new LiveFeed((e) => {
      const d = e.data as { consult_id?: string };
      if (d.consult_id !== id) return;
      if (["transcript_segment", "draft_updated", "consult_ended"].includes(e.type)) load();
    }, () => undefined);
    feed.start();
    return () => feed.stop();
  }, [id, load]);

  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setError(null); try { await fn(); await load(); } catch (x) { setError(err(x)); } finally { setBusy(false); } };

  if (noConsent) return <ConsentRequired />;
  if (!c) return error ? <ErrorNote message={error} onRetry={load} /> : <Loading />;
  const confirmed = c.draft?.status === "confirmed";
  const step = !confirmed ? 1 : 2;
  const steps = [t("consult.step.confirm"), t("consult.step.safety"), t("consult.step.sign")];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted"><Link href={`/patients/${c.patient_id}`} className="hover:underline">{t("chart.back")}</Link></p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold">{t("consult.title")}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge tone={c.status === "active" ? "confirmed" : "neutral"}>{t(`consult.status.${c.status}`)}</Badge>
              <Badge>{t(`consult.source.${c.source}`)}</Badge>
              {c.language && <Badge tone="info">{c.language}</Badge>}
            </div>
          </div>
          <ol className="flex items-center gap-2 text-sm" aria-label={t("consult.steps")}>
            {steps.map((x, i) => (
              <li key={x} aria-current={step === i + 1 ? "step" : undefined} className="flex items-center gap-2">
                <span className={`rounded-full border px-3 py-1 ${step === i + 1 ? "border-neem-600 bg-neem-600 font-medium text-white" : step > i + 1 ? "border-fine text-fine" : "border-line text-muted"}`}>{step > i + 1 ? "\u2713 " : ""}{x}</span>
                {i < steps.length - 1 && <span aria-hidden className="h-px w-4 bg-line" />}
              </li>))}
          </ol>
          {c.status === "active" && <Button variant="ghost" disabled={busy} onClick={() => act(() => api(`/api/consults/${id}/end`, { method: "POST" }))}>{t("consult.end")}</Button>}
        </div>
      </div>
      {error && <ErrorNote message={error} />}
      {c.status === "ended" && c.draft && !confirmed && (
        <div className="anim-rise rounded-xl border border-neem-600 bg-neem-50 p-4">
          <h2 className="text-lg font-semibold">{t("consult.wrapup_title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("consult.wrapup_note")}</p>
          <Button className="mt-3" disabled={busy || dirty} onClick={() => act(async () => {
            await api(`/api/consults/${id}/draft/confirm`, { method: "POST" });
            await api(`/api/consults/${id}/prescription`, { method: "POST" });
          })}>{t("consult.wrapup_go")}</Button>
          {dirty && <p className="mt-1 text-xs text-muted">{t("rx.save_to_recheck")}</p>}
        </div>)}
      <ProcedurePanel consultId={id} patientId={c.patient_id} enabled onChange={setProcBlocked} />
      {procBlocked && <p className="text-sm text-stop">{t("proc.sign_note")}</p>}
      <div className="grid gap-6 xl:grid-cols-3">
        <Transcript segments={c.segments} active={c.status === "active"} onAdd={async (text, speaker) => { await act(() => api(`/api/consults/${id}/segments`, { body: { text, speaker } })); }} />
        <DraftPanel draft={c.draft} busy={busy} onDirty={setDirty}
          onSave={(d: DraftData) => act(() => api(`/api/consults/${id}/draft`, { method: "PATCH", body: d }))}
          onExtract={() => act(() => api(`/api/consults/${id}/draft/extract`, { method: "POST" }))}
          onConfirm={() => act(() => api(`/api/consults/${id}/draft/confirm`, { method: "POST" }))} />
        <RxPanel consultId={id} enabled={confirmed} procedureBlocked={procBlocked} />
      </div>
    </div>
  );
}

export default function ConsultPage() {
  return <Shell roles={["doctor"]}><ConsultScreen /></Shell>;
}
