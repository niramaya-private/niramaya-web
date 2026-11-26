"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { LiveFeed } from "@/lib/ws";
import type { Consult, DraftData } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, ConsentRequired, ErrorNote, Loading } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Avatar, Helper, Panel } from "@/components/app/primitives";
import { DraftPanel } from "@/components/consult/DraftPanel";
import { RxPanel } from "@/components/consult/RxPanel";
import { Transcript } from "@/components/consult/Transcript";
import { WrapupPanel } from "@/components/consult/WrapupPanel";
import { ProcedurePanel } from "@/components/consult/ProcedurePanel";

export default function ConsultScreen() {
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
    <div className="flex flex-col gap-22">
      <div>
        <Link href={`/patients/${c.patient_id}`} className="inline-flex items-center gap-6 rounded-xs font-sans text-caption text-dim-2 underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-ink"><Icon name="chevronLeft" size={13} />{t("chart.back")}</Link>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-18">
          <div className="flex min-w-0 items-center gap-14">
            <Avatar name={c.patient_name ?? "?"} seed={c.patient_id} size={64} />
            <div className="min-w-0">
            <h1 className="m-0 font-serif text-h2 sm:text-h1">{c.patient_name ?? t("consult.title")}</h1>
            <div className="mt-10 flex flex-wrap items-center gap-8">
              <Badge tone={c.status === "active" ? "confirmed" : "neutral"}>{t(`consult.status.${c.status}`)}</Badge>
              <Badge>{t(`consult.source.${c.source}`)}</Badge>
              {c.language && <Badge tone="neutral">{c.language}</Badge>}
            </div>
            </div>
          </div>
          {c.status === "active" && <Button variant="ghost" disabled={busy} onClick={() => act(() => api(`/api/consults/${id}/end`, { method: "POST" }))}>{t("consult.end")}</Button>}
        </div>
        {/* the step bar: a ticked disc when done, a solid ink pill for where you are, a dashed one for what is next */}
        <ol className="m-0 mt-22 flex list-none flex-wrap items-center gap-8 p-0" aria-label={t("consult.steps")}>
          {steps.map((x, i) => {
            const done = step > i + 1;
            const here = step === i + 1;
            return (
              <li key={x} aria-current={here ? "step" : undefined} className="flex items-center gap-8">
                <span className={cn("inline-flex items-center gap-8 rounded-pill border-panel px-14 py-6 font-sans text-caption font-semibold",
                  here ? "border-ink bg-ink text-bg" : done ? "border-ink text-ink" : "border-dashed border-dim text-dim-2")}>
                  {done ? <Icon name="check" size={13} /> : <span className="font-num text-micro">{i + 1}</span>}{x}
                </span>
                {i < steps.length - 1 && <span aria-hidden className="h-[1.5px] w-18 bg-rule" />}
              </li>);
          })}
        </ol>
      </div>
      {error && <ErrorNote message={error} />}
      {c.status === "ended" && <WrapupPanel consultId={id} patientId={c.patient_id} />}
      {c.status === "ended" && c.draft && !confirmed && (
        <Panel className="reveal-in border-ink bg-ink-wash">
          <h2 className="m-0 font-disp text-h3 leading-[1.1] tracking-disp">{t("consult.wrapup_title")}</h2>
          <div className="mt-14"><Button disabled={busy || dirty} onClick={() => act(async () => {
            await api(`/api/consults/${id}/draft/confirm`, { method: "POST" });
            await api(`/api/consults/${id}/prescription`, { method: "POST" });
          })}>{t("consult.wrapup_go")}</Button></div>
          {dirty && <Helper className="mt-8">{t("rx.save_to_recheck")}</Helper>}
        </Panel>)}
      <ProcedurePanel consultId={id} patientId={c.patient_id} enabled onChange={setProcBlocked} />
      {procBlocked && <p className="m-0 text-body-s font-semibold text-alert">{t("proc.sign_note")}</p>}
      <div className="grid gap-22 xl:grid-cols-3">
        <Transcript consultId={id} segments={c.segments} active={c.status === "active"} onAdd={async (text, speaker) => { await act(() => api(`/api/consults/${id}/segments`, { body: { text, speaker } })); }} />
        <DraftPanel draft={c.draft} busy={busy} onDirty={setDirty}
          onSave={(d: DraftData) => act(() => api(`/api/consults/${id}/draft`, { method: "PATCH", body: d }))}
          onExtract={() => act(() => api(`/api/consults/${id}/draft/extract`, { method: "POST" }))}
          onConfirm={() => act(() => api(`/api/consults/${id}/draft/confirm`, { method: "POST" }))} />
        <RxPanel consultId={id} enabled={confirmed} procedureBlocked={procBlocked} />
      </div>
    </div>
  );
}
