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

function Timer({ from, to }: { from?: string; to?: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (to) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [to]);
  if (!from) return null;
  return <span className="font-num text-body-s tabular-nums text-ink">{clock((to ? new Date(to).getTime() : now) - new Date(from).getTime())}</span>;
}

/** Who, how long, what to watch for, and the two things you do while talking: record or pause, and end. */
export function ConsultTopBar({ c, risk, onEnd, busy, ending }: {
  c: Consult; risk: RiskReport | null; onEnd: () => void; busy: boolean; ending: boolean;
}) {
  const { t } = useT();
  const active = c.status === "active";
  const loud = (risk?.flags ?? []).filter((f) => f.severity !== "info").filter((f, i, all) => all.findIndex((g) => g.severity === f.severity && g.title === f.title) === i); // one pill for one sentence
  const shown = loud.slice(0, 3);
  const infoN = (risk?.flags ?? []).length - loud.length;
  return (
    <header className="flex flex-none flex-wrap items-center gap-x-16 gap-y-8 rounded-panel border-hair border-rule bg-surface px-16 py-8">
      <Link href={`/patients/${c.patient_id}`} aria-label={t("chart.back")} title={t("chart.back")} className="grid h-32 w-32 flex-none place-items-center rounded-pill border-panel border-rule text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"><Icon name="chevronLeft" size={14} /></Link>
      <Avatar name={c.patient_name ?? "?"} seed={c.avatar_seed ?? c.patient_id} age={c.age} size={36} />
      <div className="min-w-0 max-w-[16rem]">
        <h1 className="m-0 truncate font-disp text-h4 leading-[1.1]" title={c.patient_name ?? undefined}>{c.patient_name ?? t("consult.title")}</h1>
        <div className="mt-2 truncate font-sans text-caption text-dim-2">{[c.age != null ? t("lc.age_years", { n: c.age }) : null, c.sex].filter(Boolean).join(", ")}</div>
      </div>
      <div className="flex flex-none items-center gap-8">
        <Timer from={c.started_at} to={c.ended_at} />
        <Badge tone={active ? "confirmed" : "neutral"}>{t(`consult.status.${c.status}`)}</Badge>
        {c.language && <Badge tone="neutral"><Icon name="globe" size={10} />{c.language}</Badge>}
      </div>
      <div className="order-last flex min-w-0 basis-full flex-wrap items-center gap-8 border-t border-rule pt-8" role="group" aria-label={t("risk.title")}>
        <span className="font-num text-micro uppercase tracking-label text-dim-2">{t("lc.risks")}</span>
        {!risk && <span className="font-sans text-caption text-dim-2">{t("lc.checking")}</span>}
        {risk && loud.length === 0 && <span className="min-w-0 truncate font-sans text-caption text-dim-2" title={t("lc.no_flags")}>{t("lc.no_flags")}</span>}
        {shown.map((f) => <span key={f.key} className="max-w-[17rem] min-w-0"><FlagChip flag={f} /></span>)}
        {loud.length > shown.length && <Badge>{t("lc.more_flags", { n: loud.length - shown.length })}</Badge>}
        {infoN > 0 && <Badge tone="info">{t("lc.info_n", { n: infoN })}</Badge>}
      </div>
      {active && <Button variant="ghost" size="xs" className="ml-auto flex-none" disabled={busy || ending} onClick={onEnd}>{t("consult.end")}</Button>}
    </header>
  );
}
