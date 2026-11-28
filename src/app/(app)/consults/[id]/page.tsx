"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { LiveFeed } from "@/lib/ws";
import type { Consult, FinalizeResult, RiskReport, UnresolvedFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { ConsentRequired, ErrorNote, Loading } from "@/components/ui";
import { PageShell } from "@/components/app/primitives";
import { useAgentScope } from "@/components/agent/scope";
import { ConsultTopBar } from "@/components/consult/ConsultTopBar";
import { NotesColumn } from "@/components/consult/NotesColumn";
import { PILL_LANE, RecorderPill } from "@/components/consult/RecorderPill";
import { reasonOk } from "@/components/consult/FlagChip";
import { ReviewModal } from "@/components/consult/ReviewModal";
import { RxColumn } from "@/components/consult/RxColumn";
import { SentSummary } from "@/components/consult/SentSummary";
import { TranscriptColumn } from "@/components/consult/TranscriptColumn";
import { foldReport } from "@/components/consult/format";
import { useDraft } from "@/components/consult/useDraft";
import { useRecorder } from "@/components/consult/useRecorder";

/** The live consult: prescription on the left, the notes the agent drafts in the middle, the conversation on the right. */
export default function ConsultScreen() {
  const { id } = useParams<{ id: string }>();
  const { t, err } = useT();
  const [c, setC] = useState<Consult | null>(null);
  const [noConsent, setNoConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [risk, setRisk] = useState<RiskReport | null>(null);
  const [focusSeq, setFocusSeq] = useState<number | null>(null);
  const [hint, setHint] = useState("auto");
  const [review, setReview] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({}); // typed reasons by flag key (medicine and alert), shared by the cards and the review list
  const onType = useCallback((key: string, text: string) => setReasons((r) => ({ ...r, [key]: text })), []);
  const riskTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try { setC((await api<Consult>(`/api/consults/${id}`)).data); setNoConsent(false); }
    catch (x) { if (x instanceof ApiError && x.code === "CONSENT_REQUIRED") setNoConsent(true); else setError(err(x)); }
  }, [id, err]);
  useEffect(() => { load(); }, [load]);

  const loadRisk = useCallback(() => {
    if (riskTimer.current) clearTimeout(riskTimer.current);
    riskTimer.current = setTimeout(() => { api<RiskReport>(`/api/consults/${id}/risk`).then((r) => setRisk(foldReport(r.data))).catch(() => undefined); }, 400);
  }, [id]);
  useEffect(() => () => { if (riskTimer.current) clearTimeout(riskTimer.current); }, []);
  const version = c?.draft?.version;
  useEffect(() => { if (c) loadRisk(); }, [version, c?.status, loadRisk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // lines and notes arrive as they are heard; a slow poll covers a dropped connection
    const feed = new LiveFeed((e) => {
      const d = e.data as { consult_id?: string };
      if (d.consult_id !== id) return;
      if (["transcript_segment", "draft_updated", "consult_ended"].includes(e.type)) load();
    }, () => undefined);
    feed.start();
    const poll = setInterval(load, 4000);
    return () => { feed.stop(); clearInterval(poll); };
  }, [id, load]);

  const active = c?.status === "active";
  const confirmed = c?.draft?.status === "confirmed";
  const draft = useDraft(id, c?.draft ?? null, confirmed, loadRisk);
  const rec = useRecorder(id, (c?.segments ?? []).reduce((m, s) => Math.max(m, s.seq + 1), 0), hint);
  useEffect(() => { if (c && !active) rec.finish(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // Read the conversation so far into notes and a prescription draft. Waits for the audio already sent, asks the model once
  // (the server falls back to the rules and says so), then reloads. One at a time; a request made meanwhile runs right after.
  const [updating, setUpdating] = useState(false);
  const running = useRef(false);
  const again = useRef(false);
  const process = useCallback(async () => {
    if (running.current) { again.current = true; return; }
    running.current = true; setUpdating(true);
    try {
      await rec.drain();
      await draft.flush();
      await api(`/api/consults/${id}/process`, { body: { model: true } });
      await load();
    } catch (x) { setError(err(x)); }
    finally { running.current = false; setUpdating(false); if (again.current) { again.current = false; void process(); } }
  }, [id, load, err]); // eslint-disable-line react-hooks/exhaustive-deps
  const onPause = () => { rec.pause(); void process(); };
  const onTick = () => { rec.finish(); void process(); };
  // the recorder opens by itself when a live consult opens (the browser asks for the microphone once)
  const auto = useRef(false);
  useEffect(() => { if (c && active && !confirmed && !auto.current && rec.status === "idle") { auto.current = true; void rec.start(); } }, [c, active, confirmed, rec.status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // every 20 seconds while listening
    if (rec.status !== "listening") return;
    const i = setInterval(() => { void process(); }, 20000);
    return () => clearInterval(i);
  }, [rec.status, process]);

  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setError(null); try { await fn(); await load(); } catch (x) { setError(err(x)); } finally { setBusy(false); } };
  const aliasesOf = (key: string) => risk?.flags.find((f) => f.key === key)?.aliases ?? [];
  const reason = (key: string, text: string) => act(async () => { let r: { data: RiskReport } | null = null; for (const k of [key, ...(aliasesOf(key))]) r = await api<RiskReport>(`/api/consults/${id}/risk/override`, { body: { key: k, reason: text } }); if (r) setRisk(foldReport(r.data)); });

  const send = async () => {
    setSending(true); setError(null);
    try {
      await draft.flush();
      const typed = Object.fromEntries((risk?.open ?? []).filter((k) => reasonOk(reasons[k])).flatMap((k) => [k, ...aliasesOf(k)].map((x) => [x, reasons[k].trim()])));
      await api<FinalizeResult>(`/api/consults/${id}/finalize`, { body: { reasons: typed } });
      setReview(false);
      rec.finish();
      await load();
    } catch (x) {
      if (x instanceof ApiError && x.code === "FLAGS_UNRESOLVED") { loadRisk(); setReview(true); setError(((x.details as UnresolvedFlag[] | undefined) ?? []).some((d) => d.waiting_review) ? t("lc.review_waiting") : null); }
      else if (x instanceof ApiError && x.code === "PRESCRIPTION_INCOMPLETE") {
        // name the exact medicine and field; the line opens with the missing field marked
        const gaps = (x.details as { drug: string; missing: string[] }[] | undefined) ?? [];
        setAttempted(true);
        setError(gaps.length ? gaps.map((g) => t("lc.incomplete", { drug: g.drug.charAt(0).toUpperCase() + g.drug.slice(1), fields: g.missing.map((m) => t(`rx.review.${m}`)).join(", ") })).join(" ") : err(x));
        void load();
      }
      else setError(err(x));
    } finally { setSending(false); }
  };
  const onSend = () => { if ((risk?.open.length ?? 0) > 0) setReview(true); else void send(); };

  useAgentScope(c ? { patient_id: c.patient_id, consult_id: c.id, label: c.patient_name ?? undefined } : null);

  if (noConsent) return <PageShell width="reading"><ConsentRequired /></PageShell>;
  if (!c) return <PageShell>{error ? <ErrorNote message={error} onRetry={load} /> : <Loading />}</PageShell>;
  const done = c.status === "ended" && confirmed;
  return (
    <PageShell fill className="gap-24">
      <ConsultTopBar c={c} risk={risk} busy={busy} ending={busy}
        onEnd={() => act(async () => { rec.finish(); await rec.drain(); await draft.flush(); await api(`/api/consults/${id}/end`, { method: "POST" }); })} />
      {error && <ErrorNote message={error} />}
      {done ? <SentSummary c={c} data={draft.data} /> : (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)_minmax(0,0.95fr)] gap-24">
          <RxColumn data={draft.data} edit={draft.edit} locked={confirmed} confirmed={confirmed} flags={risk?.flags ?? []} busy={busy} sending={sending} saving={draft.saving} attempted={attempted} reasons={reasons} onType={onType}
            onReason={reason} onFocus={setFocusSeq} onSend={onSend} />
          <div className="min-h-0 overflow-y-auto rounded-panel border-hair border-rule bg-surface">
            <NotesColumn data={draft.data} edit={draft.edit} locked={confirmed} confirmed={confirmed} flags={risk?.flags ?? []} history={risk?.history ?? null} busy={busy} saving={draft.saving} updating={updating}
              onFocus={(s) => { setFocusSeq(s); setTimeout(() => setFocusSeq(null), 3500); }}
              onRefresh={() => act(async () => { await draft.flush(); await api(`/api/consults/${id}/draft/extract`, { method: "POST" }); })} />
          </div>
          <TranscriptColumn segments={c.segments} active={active} locked={confirmed} focusSeq={focusSeq} listening={rec.status === "listening"} failed={rec.failed} hint={hint} onHint={setHint}
            onAdd={async (text, speaker) => { await act(() => api(`/api/consults/${id}/segments`, { body: { text, speaker } })); }}
            onFlip={(seq, speaker) => act(() => api(`/api/consults/${id}/segments/${seq}`, { method: "PATCH", body: { speaker } }))} />
        </div>)}
      {active && !confirmed && <RecorderPill status={rec.status} elapsed={rec.elapsed} updating={updating} bar={rec.bar} onStart={() => void rec.start()} onPause={onPause} onTick={onTick} onDiscard={() => rec.discard()} />}
      {active && !confirmed && <div aria-hidden className="flex-none" style={{ height: PILL_LANE - 24 }} />}
      <ReviewModal open={review} onClose={() => setReview(false)} flags={risk?.flags ?? []} open_={risk?.open ?? []} busy={busy || sending} reasons={reasons} onType={onType} onReason={reason} onSend={send} />
    </PageShell>
  );
}
