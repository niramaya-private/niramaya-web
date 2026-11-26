"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Consult, RiskReport } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Avatar } from "@/components/app/primitives";
import { FlagChip } from "./FlagChip";
import { clock } from "./format";
import type { RecorderStatus } from "./useRecorder";

function Timer({ from, to }: { from?: string; to?: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (to) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [to]);
  if (!from) return null;
  return <span className="font-num text-body-s tabular-nums text-ink">{clock((to ? new Date(to).getTime() : now) - new Date(from).getTime())}</span>;
}

/** Who, how long, what to watch for, and the two things you do while talking: record or pause, and end. */
export function ConsultTopBar({ c, risk, status, onRecord, onPause, onEnd, busy, ending }: {
  c: Consult; risk: RiskReport | null; status: RecorderStatus; onRecord: () => void; onPause: () => void; onEnd: () => void; busy: boolean; ending: boolean;
}) {
  const { t } = useT();
  const active = c.status === "active";
  const listening = status === "listening";
  const loud = (risk?.flags ?? []).filter((f) => f.severity !== "info");
  const shown = loud.slice(0, 3);
  const infoN = (risk?.flags ?? []).length - loud.length;
  return (
    <header className="flex flex-none flex-col gap-12 rounded-panel border-hair border-rule bg-surface px-22 py-14">
      <div className="flex flex-wrap items-center gap-x-18 gap-y-10">
        <Link href={`/patients/${c.patient_id}`} aria-label={t("chart.back")} title={t("chart.back")} className="grid h-32 w-32 flex-none place-items-center rounded-pill border-panel border-rule text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"><Icon name="chevronLeft" size={14} /></Link>
        <Avatar name={c.patient_name ?? "?"} seed={c.avatar_seed ?? c.patient_id} age={c.age} size={44} />
        <div className="min-w-0">
          <h1 className="m-0 truncate font-disp text-h3 leading-[1.1]">{c.patient_name ?? t("consult.title")}</h1>
          <div className="mt-2 font-sans text-caption text-dim-2">{[c.age != null ? t("lc.age_years", { n: c.age }) : null, c.sex].filter(Boolean).join(", ")}</div>
        </div>
        <div className="flex items-center gap-8">
          <Timer from={c.started_at} to={c.ended_at} />
          <Badge tone={active ? "confirmed" : "neutral"}>{t(`consult.status.${c.status}`)}</Badge>
          {c.language && <Badge tone="neutral"><Icon name="globe" size={10} />{c.language}</Badge>}
        </div>
        <div className="ml-auto flex items-center gap-10">
          {active && (listening
            ? <Button variant="ghost" onClick={onPause}><Icon name="pause" size={14} />{t("lc.pause")}</Button>
            : <Button variant="ghost" disabled={status === "starting"} onClick={onRecord}><Icon name="mic" size={14} />{t("lc.record")}</Button>)}
          {active && <Button variant="ghost" disabled={busy || ending} onClick={onEnd}>{t("consult.end")}</Button>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-8" aria-label={t("risk.title")}>
        <span className="mr-4 font-num text-micro uppercase tracking-label text-dim-2">{t("lc.risks")}</span>
        {!risk && <span className="font-sans text-caption text-dim-2">{t("lc.checking")}</span>}
        {risk && loud.length === 0 && <span className="font-sans text-caption text-dim-2">{t("lc.no_flags")}</span>}
        {shown.map((f) => <span key={f.key} className="max-w-[22rem] min-w-0"><FlagChip flag={f} /></span>)}
        {loud.length > shown.length && <Badge>{t("lc.more_flags", { n: loud.length - shown.length })}</Badge>}
        {infoN > 0 && <Badge tone="info">{t("lc.info_n", { n: infoN })}</Badge>}
      </div>
    </header>
  );
}
