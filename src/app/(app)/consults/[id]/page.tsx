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

function ConsultScreen() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const [c, setC] = useState<Consult | null>(null);
  const [noConsent, setNoConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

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
  return (
    <div className="space-y-6">
      <Link href={`/patients/${c.patient_id}`} className="text-sm text-neem-700 underline">{t("chart.back")}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{t("consult.title")}</h1>
        <Badge tone={c.status === "active" ? "confirmed" : "neutral"}>{t(`consult.status.${c.status}`)}</Badge>
        <Badge>{t(`consult.source.${c.source}`)}</Badge>
        {c.status === "active" && <Button variant="ghost" disabled={busy} onClick={() => act(() => api(`/api/consults/${id}/end`, { method: "POST" }))}>{t("consult.end")}</Button>}
      </div>
      {error && <ErrorNote message={error} />}
      {c.status === "ended" && c.draft && !confirmed && (
        <div className="rounded-xl border border-neem-700 bg-neem-50 p-4">
          <h2 className="text-lg font-semibold">{t("consult.wrapup_title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("consult.wrapup_note")}</p>
          <Button className="mt-3" disabled={busy || dirty} onClick={() => act(async () => {
            await api(`/api/consults/${id}/draft/confirm`, { method: "POST" });
            await api(`/api/consults/${id}/prescription`, { method: "POST" });
          })}>{t("consult.wrapup_go")}</Button>
          {dirty && <p className="mt-1 text-xs text-draft">{t("rx.save_to_recheck")}</p>}
        </div>)}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Transcript segments={c.segments} active={c.status === "active"} onAdd={async (text, speaker) => { await act(() => api(`/api/consults/${id}/segments`, { body: { text, speaker } })); }} />
          <RxPanel consultId={id} enabled={confirmed} />
        </div>
        <DraftPanel draft={c.draft} busy={busy} onDirty={setDirty}
          onSave={(d: DraftData) => act(() => api(`/api/consults/${id}/draft`, { method: "PATCH", body: d }))}
          onExtract={() => act(() => api(`/api/consults/${id}/draft/extract`, { method: "POST" }))}
          onConfirm={() => act(() => api(`/api/consults/${id}/draft/confirm`, { method: "POST" }))} />
      </div>
    </div>
  );
}

export default function ConsultPage() {
  return <Shell roles={["doctor"]}><ConsultScreen /></Shell>;
}
