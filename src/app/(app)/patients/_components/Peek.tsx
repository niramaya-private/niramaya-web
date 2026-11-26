"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { timeAgo } from "@/lib/format";
import type { Lab, MonitoringSeries, PatientMessage, RosterRow } from "@/lib/types";
import { Button } from "@/components/ui";
import { Avatar, Helper, SidePanel, Skeleton } from "@/components/app/primitives";
import { Spark } from "./Spark";
import { loadSeries } from "./series";

const ORDER = ["heart_rate", "blood_pressure", "blood_glucose", "steps", "sleep_hours"];

/** A right-hand peek at one patient: the 14 day series, results waiting for review, the last messages, and the way into the full chart. */
export function Peek({ r, onClose, onStart, onUpdate, busy }: { r: RosterRow | null; onClose: () => void; onStart: (id: string) => void; onUpdate: (r: RosterRow) => void; busy: boolean }) {
  const { t, lang } = useT();
  const [series, setSeries] = useState<MonitoringSeries[] | null>(null);
  const [labs, setLabs] = useState<Lab[] | null>(null);
  const [msgs, setMsgs] = useState<PatientMessage[] | null>(null);
  const id = r?.patient_id;
  const active = !!r?.access.active;

  useEffect(() => {
    if (!id || !active) return;
    let live = true;
    setSeries(null); setLabs(null); setMsgs(null);
    loadSeries(id).then((s) => live && setSeries(s)).catch(() => live && setSeries([]));
    api<Lab[]>(`/api/patients/${id}/labs`).then((x) => live && setLabs(x.data.filter((l) => l.status === "draft"))).catch(() => live && setLabs([]));
    api<PatientMessage[]>(`/api/patients/${id}/messages`).then((x) => live && setMsgs(x.data.slice(0, 3))).catch(() => live && setMsgs([]));
    return () => { live = false; };
  }, [id, active]);

  const sorted = series ? [...series].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)) : null;
  const label = (type: string) => t(`peek.series.${type}`);
  const h = "m-0 mb-12 font-sans text-caption font-semibold text-dim-2";

  return (
    <SidePanel open={!!r} onClose={onClose} side="right" width={480} title={r?.name ?? ""}>
      {r && (
        <div className="flex flex-col gap-24 px-24 pb-24 pt-4">
          <div className="flex flex-col gap-16">
            <div className="flex items-center gap-16">
              <Avatar name={r.name ?? "?"} seed={r.patient_id} age={r.age} size={56} />
              <p className="m-0 font-sans text-body-s text-dim-2">{r.age != null ? t("desk.age", { age: r.age }) : "–"}</p>
            </div>
            <div className="flex flex-wrap gap-8">
              <Link href={`/patients/${r.patient_id}`} className="inline-flex h-40 items-center rounded-pill bg-ink px-20 font-sans text-caption font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("peek.open_chart")}</Link>
              {active && <Button variant="ghost" disabled={busy} onClick={() => onStart(r.patient_id)}>{t("desk.start_consult")}</Button>}
              {active && <Button variant="ghost" onClick={() => onUpdate(r)}>{t("update.action")}</Button>}
            </div>
          </div>
          {!active ? <Helper>{t("roster.ended_help")}</Helper> : (
            <>
              <section aria-label={t("peek.series")}>
                <h3 className={h}>{t("peek.series")}</h3>
                {!sorted ? <Skeleton className="h-card w-full" /> : sorted.length === 0 ? <Helper>{t("peek.no_series")}</Helper> : (
                  <ul className="m-0 grid list-none grid-cols-1 gap-8 p-0">
                    {sorted.map((s) => {
                      const vals = s.points.map((p) => p.value);
                      const last = s.points[s.points.length - 1];
                      return (
                        <li key={s.type} className="flex items-center justify-between gap-16 rounded-lg bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)] px-16 py-12">
                          <span className="min-w-0"><span className="block font-sans text-caption text-dim-2">{label(s.type)}</span>
                            <span className="whitespace-nowrap font-sans text-body font-semibold text-ink">{last ? `${last.value}${last.value2 != null ? `/${last.value2}` : ""}` : "–"} <span className="text-caption font-normal text-dim-2">{s.unit}</span></span>
                            <span className="block font-sans text-xs text-dim-2">{vals.length ? t("peek.range", { min: Math.min(...vals), max: Math.max(...vals) }) : ""}</span></span>
                          <Spark values={vals} width={190} height={44} />
                        </li>);
                    })}
                  </ul>)}
              </section>
              <section aria-label={t("peek.labs")}>
                <h3 className={h}>{t("peek.labs")}</h3>
                {!labs ? <Skeleton className="h-40 w-full" /> : labs.length === 0 ? <Helper>{t("peek.no_labs")}</Helper> : (
                  <ul className="m-0 list-none p-0">{labs.map((l) => <li key={l.id} className="flex items-center justify-between border-b border-rule py-8 font-sans text-body-s last:border-b-0"><span>{l.analyte}</span><span className="text-dim-2">{l.value} {l.unit}</span></li>)}</ul>)}
              </section>
              <section aria-label={t("peek.messages")}>
                <h3 className={h}>{t("peek.messages")}</h3>
                {!msgs ? <Skeleton className="h-40 w-full" /> : msgs.length === 0 ? <Helper>{t("peek.no_messages")}</Helper> : (
                  <ul className="m-0 list-none p-0">{msgs.map((m) => <li key={m.id} className="border-b border-rule py-12 last:border-b-0"><span className="flex items-baseline justify-between gap-8 font-sans text-body-s font-semibold text-ink"><span className="truncate">{m.title}</span><span className="flex-none text-caption font-normal text-dim-2">{timeAgo(m.created_at, lang)}</span></span><span className="mt-2 line-clamp-2 block font-sans text-caption text-dim-2">{m.body}</span></li>)}</ul>)}
              </section>
            </>)}
        </div>)}
    </SidePanel>
  );
}
