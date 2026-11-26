"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import type { Medication } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Helper, Panel, Skeleton } from "@/components/app/primitives";
import { DoseStrip, type DoseDay } from "./charts";

interface Dose { medication_id: string; scheduled_at: string; status: string }
const DAYS = 14;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Current medicines with a 14 day dose strip each: one square a day, darker when more of that day's doses were taken. */
export function MedicinesTab({ id, meds }: { id: string; meds: Medication[] }) {
  const { t } = useT();
  const [doses, setDoses] = useState<Record<string, Dose[]> | null>(null);

  useEffect(() => {
    let live = true;
    const dates = Array.from({ length: DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (DAYS - 1 - i)); return ymd(d); });
    Promise.all(dates.map((day) => api<Dose[]>(`/api/patients/${id}/doses?date=${day}`).then((r) => [day, r.data] as const).catch(() => [day, [] as Dose[]] as const)))
      .then((rows) => { if (live) setDoses(Object.fromEntries(rows)); });
    return () => { live = false; };
  }, [id]);

  if (meds.length === 0) return <Panel><Helper>{t("common.none")}</Helper></Panel>;
  return (
    <div className="flex flex-col gap-14">
      {meds.map((m) => {
        const days: DoseDay[] = doses ? Object.entries(doses).sort(([a], [b]) => a.localeCompare(b)).map(([day, list]) => {
          const mine = list.filter((x) => x.medication_id === m.id && x.status !== "pending");
          return { day, taken: mine.filter((x) => x.status === "taken").length, total: mine.length };
        }) : [];
        const taken = days.reduce((n, d) => n + d.taken, 0), total = days.reduce((n, d) => n + d.total, 0);
        return (
          <Panel key={m.id}>
            <div className="flex flex-wrap items-start justify-between gap-12">
              <div className="min-w-0">
                <h3 className="m-0 break-words font-serif text-[20px] font-medium text-ink">{m.name} <span className="font-sans text-body-s font-normal text-dim-2">{m.dose_text}</span></h3>
                <p className="m-0 mt-2 font-sans text-caption text-dim-2">{t("chart.times", { times: m.times.join(", ") })}</p>
              </div>
              <div className="flex items-center gap-10"><Badge tone="neutral">{m.source}</Badge>
                <span className="font-sans text-[24px] font-semibold leading-none tracking-[-0.02em] text-ink">{doses ? (total ? `${Math.round((taken / total) * 100)}%` : "–") : ""}</span></div>
            </div>
            <div className="mt-14">{doses ? <DoseStrip days={days} label={t("pc.dose_strip", { name: m.name })} /> : <Skeleton className="h-[22px] w-full" />}</div>
            <p className="m-0 mt-6 flex justify-between font-sans text-[12px] text-dim-2"><span>{t("pc.days_ago", { n: DAYS })}</span><span>{t("pc.today")}</span></p>
          </Panel>);
      })}
    </div>
  );
}
