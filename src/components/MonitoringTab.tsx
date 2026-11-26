"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/format";
import type { MonitoringSeries, PatientMessage } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Card, EmptyState, ErrorNote, Loading } from "@/components/ui";
import { Helper } from "@/components/app/primitives";

const VITAL_KEYS = ["heart_rate", "blood_pressure", "glucose", "steps"];
const canon = (type: string) => (type === "blood_glucose" ? "glucose" : type);
const when = (p: { t?: string; day?: string; measured_at?: string }) => p.measured_at ?? p.t ?? p.day ?? "";

/** A calm 14 day line: one stroke, the range written under it. No axes, no animation. */
function Chart({ s, label }: { s: MonitoringSeries; label: string }) {
  const vals = s.points.map((p) => p.value);
  const w = 600, h = 72, pad = 8;
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const xy = vals.map((v, i) => [pad + (vals.length === 1 ? (w - 2 * pad) / 2 : (i / (vals.length - 1)) * (w - 2 * pad)), h - pad - ((v - min) / span) * (h - 2 * pad)] as const);
  const last = s.points[s.points.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" className="h-auto w-full" aria-label={`${label}: ${vals.length} readings, from ${min} to ${max} ${s.unit}`}>
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} stroke="var(--rule)" strokeWidth="1" />
      {xy.length > 1 && <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--pine-2)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === xy.length - 1 ? 4 : 2.2} fill="var(--pine-2)" />)}
      <title>{last ? `${last.value}${last.value2 != null ? `/${last.value2}` : ""} ${s.unit}` : ""}</title>
    </svg>
  );
}

export function MonitoringTab({ patientId }: { patientId: string }) {
  const { t, err, lang } = useT();
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    api<MonitoringSeries[] | { series: MonitoringSeries[] }>(`/api/patients/${patientId}/monitoring`)
      .then((r) => setSeries(Array.isArray(r.data) ? r.data : r.data.series ?? []))
      .catch((x) => { if (x instanceof ApiError && x.status === 404) setSeries([]); else setError(err(x)); });
  }, [patientId, err]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorNote message={error} onRetry={load} />;
  if (!series) return <Loading />;
  const sorted = [...series].sort((a, b) => (VITAL_KEYS.indexOf(canon(a.type)) + 99) % 99 - (VITAL_KEYS.indexOf(canon(b.type)) + 99) % 99);
  if (sorted.length === 0) return <EmptyState message={t("monitor.empty")} />;
  return (
    <div className="flex flex-col gap-22">
      <Helper>{t("monitor.note")}</Helper>
      <div className="grid gap-22 md:grid-cols-2">
        {sorted.map((s) => {
          const label = VITAL_KEYS.includes(canon(s.type)) ? t(`roster.vital.${canon(s.type)}`) : s.type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
          const src = Array.isArray(s.source) ? s.source.join(", ") : s.source;
          const last = s.points[s.points.length - 1];
          return (
            <Card key={s.type} title={label} meta={src ? t("monitor.source", { source: src }) : undefined}>
              {s.points.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("monitor.no_readings")}</p> : (
                <>
                  <p className="m-0 mb-6 font-num text-h4 font-semibold">{last.value}{last.value2 != null ? `/${last.value2}` : ""} <span className="text-caption font-normal text-dim-2">{s.unit}</span></p>
                  <Chart s={s} label={label} />
                  <div className="mt-6 flex justify-between font-sans text-micro text-dim-2">
                    <span>{fmtDate(when(s.points[0]), lang)}</span><span>{t("monitor.range", { min: Math.min(...s.points.map((p) => p.value)), max: Math.max(...s.points.map((p) => p.value)) })}</span><span>{fmtDate(when(last), lang)}</span>
                  </div>
                </>)}
              <p className="m-0 mt-10 font-sans text-caption text-dim-2">{s.last_synced_at ? t("monitor.synced", { when: timeAgo(s.last_synced_at, lang) }) : <Badge tone="unknown">{t("roster.never")}</Badge>}</p>
            </Card>);
        })}
      </div>
    </div>
  );
}

/** What the doctor has sent to this patient, and whether it was read. */
export function MessagesList({ patientId, refreshKey }: { patientId: string; refreshKey: number }) {
  const { t, lang } = useT();
  const [msgs, setMsgs] = useState<PatientMessage[] | null>(null);
  useEffect(() => {
    api<PatientMessage[]>(`/api/patients/${patientId}/messages`).then((r) => setMsgs(r.data)).catch(() => setMsgs([]));
  }, [patientId, refreshKey]);
  return (
    <Card title={t("messages.title")} meta={msgs?.length}>
      {!msgs ? <Loading /> : msgs.length === 0 ? <Helper>{t("messages.empty")}</Helper> : (
        <ul className="m-0 list-none p-0">
          {msgs.map((m) => (
            <li key={m.id} className="border-b border-rule py-10 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-8">
                <span className="font-sans text-body-s font-semibold">{m.title}</span>
                <span className="flex items-center gap-8"><Badge>{t(`update.kind.${m.kind}`)}</Badge><Badge tone={m.status === "read" ? "confirmed" : "draft"}>{t(`messages.status.${m.status}`)}</Badge></span>
              </div>
              <p className="m-0 mt-4 whitespace-pre-wrap font-sans text-body-s text-dim-2">{m.body}</p>
              <p className="m-0 mt-4 font-sans text-micro text-dim-2">{timeAgo(m.created_at, lang)}</p>
            </li>))}
        </ul>)}
    </Card>
  );
}
