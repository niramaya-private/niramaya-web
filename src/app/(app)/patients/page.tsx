"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { fmtDate, fmtTime, isStale, timeAgo } from "@/lib/format";
import type { RosterRow, RosterVital } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, EmptyState, ErrorNote, PageHeader } from "@/components/ui";
import { SendUpdateModal } from "@/components/SendUpdate";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Input } from "@/components/shadcn/input";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Bar, Helper, Panel, Skeleton } from "@/components/app/primitives";

const VITALS = [["heart_rate", "roster.vital.heart_rate"], ["blood_pressure", "roster.vital.blood_pressure"], ["glucose", "roster.vital.glucose"], ["steps", "roster.vital.steps"]] as const;

function VitalChip({ label, v, lang }: { label: string; v: RosterVital | null | undefined; lang: string }) {
  const val = v ? `${v.value}${v.value2 != null ? `/${v.value2}` : ""}` : null;
  return (
    <span className="inline-flex min-w-0 flex-col rounded-notice border-hair border-rule px-10 py-4 [overflow-wrap:anywhere]" title={v ? `${label}: ${val} ${v.unit}, ${timeAgo(v.measured_at, lang)}` : label}>
      <span className="font-sans text-micro text-dim-2">{label}</span>
      {v ? (
        <>
          <span className="font-num text-caption font-semibold text-ink">{val} <span className="font-normal text-dim-2">{v.unit}</span></span>
          <span className="font-sans text-micro text-dim-2">{fmtTime(v.measured_at, lang)}{v.flag && v.flag !== "normal" && v.flag !== "unknown" ? ` · ${v.flag}` : ""}</span>
        </>
      ) : <span className="font-num text-caption text-dim-2" aria-label="unknown">{"–"}</span>}
    </span>
  );
}

function Roster() {
  const { t, err, lang } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const sort = sp.get("sort") === "flags" ? "flags" : "synced";
  const flagged = sp.get("flagged") === "1";
  const [rows, setRows] = useState<RosterRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<RosterRow | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<RosterRow[]>("/api/doctor/roster").then((r) => setRows(r.data)).catch((x) => setError(err(x)));
  }, [err]);
  useEffect(() => { load(); }, [load]);

  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false });
  };

  const shown = useMemo(() => {
    const list = (rows ?? []).filter((r) => (r.name ?? "").toLowerCase().includes(q.toLowerCase()) && (!flagged || (r.open_flags ?? 0) > 0));
    const ts = (r: RosterRow) => (r.last_synced_at ? new Date(r.last_synced_at).getTime() : 0);
    return list.sort((a, b) => (sort === "flags" ? (b.open_flags ?? 0) - (a.open_flags ?? 0) || ts(b) - ts(a) : ts(b) - ts(a)));
  }, [rows, q, sort, flagged]);

  const th = "px-10 py-10 text-left font-sans text-caption font-medium text-dim-2";
  return (
    <div>
      <PageHeader title={t("nav.patients_short")} purpose={t("patients.purpose")} />
      <div className="mb-22 flex flex-wrap items-center gap-12">
        <div className="relative w-full max-w-[360px]">
          <Icon name="search" size={16} className="pointer-events-none absolute left-18 top-1/2 -translate-y-1/2 text-dim-2" />
          <Input data-primary-search type="search" aria-label={t("patients.search")} placeholder={t("patients.search")} value={q} onChange={(e) => setParam("q", e.target.value || null)} className="pl-44" />
        </div>
        <Select aria-label={t("roster.sort")} value={sort} onChange={(e) => setParam("sort", e.target.value === "synced" ? null : e.target.value)} className="py-10 pl-14 pr-32 text-body-s">
          <option value="synced">{t("roster.sort.synced")}</option><option value="flags">{t("roster.sort.flags")}</option>
        </Select>
        <label className="flex items-center gap-8 font-sans text-body-s text-ink max-sm:min-h-44">
          <input type="checkbox" checked={flagged} onChange={(e) => setParam("flagged", e.target.checked ? "1" : null)} className="h-18 w-18 accent-[var(--ink)]" />{t("roster.only_flagged")}
        </label>
      </div>
      {error && <ErrorNote message={error} onRetry={load} />}
      {!rows && !error && <Panel aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-14 border-b border-rule py-14 last:border-b-0"><Skeleton className="h-chip w-chip" /><Skeleton className="h-14 w-[30%]" /><Skeleton className="h-14 w-[40%]" /></div>)}</Panel>}
      {rows && shown.length === 0 && (
        <EmptyState message={t("patients.empty")} action={<Link href="/desk" className="rounded-xs text-caption text-ink underline underline-offset-[3px]">{t("nav.desk")}</Link>} />
      )}
      {shown.length > 0 && (
        <Panel className="hidden p-0 md:flex">
          <div role="region" aria-label={t("nav.patients_short")} tabIndex={0} className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[960px] border-collapse">
              <thead><tr className="border-b border-rule">
                <th className={th}>{t("roster.col.patient")}</th><th className={th}>{t("roster.col.synced")}</th><th className={th}>{t("roster.col.vitals")}</th>
                <th className={th}>{t("roster.col.adherence")}</th><th className={th}>{t("roster.col.flags")}</th><th className={th}>{t("roster.col.access")}</th><th className={th}><span className="sr-only">{t("roster.col.actions")}</span></th>
              </tr></thead>
              <tbody data-stagger>
                {shown.map((r, i) => {
                  const active = r.access.active;
                  const stale = r.last_synced_at ? isStale(r.last_synced_at) : false;
                  return (
                    <tr key={r.patient_id} className="row-stagger border-b border-rule align-top last:border-b-0" style={{ ["--i" as string]: i }}>
                      <td className="px-10 py-14">
                        <span className="flex items-center gap-12">
                          <span aria-hidden className="grid h-chip w-chip flex-none place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(r.name ?? "?").slice(0, 1)}</span>
                          <span className="min-w-[120px] max-w-[190px] [overflow-wrap:anywhere]"><Link href={`/patients/${r.patient_id}`} className="font-sans text-body-s font-semibold text-ink no-underline hover:underline">{r.name ?? r.patient_id.slice(0, 8)}</Link>
                            {active && r.age != null && <span className="block font-sans text-caption text-dim-2">{t("desk.age", { age: r.age })}</span>}</span>
                        </span>
                      </td>
                      {active ? (
                        <>
                          <td className="whitespace-nowrap px-10 py-14 font-sans text-body-s">
                            {r.last_synced_at ? (
                              <span className="flex flex-col gap-4" title={fmtDate(r.last_synced_at, lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}>
                                <span className="text-ink">{timeAgo(r.last_synced_at, lang)}</span>
                                {stale && <Badge tone="draft">{t("roster.stale")}</Badge>}
                              </span>
                            ) : <Badge tone="unknown">{t("roster.never")}</Badge>}
                          </td>
                          <td className="px-10 py-14"><span className="grid w-[210px] grid-cols-2 gap-8">{VITALS.map(([k, lk]) => <VitalChip key={k} label={t(lk)} v={r.vitals?.[k]} lang={lang} />)}</span></td>
                          <td className="w-[110px] px-10 py-14">
                            {r.adherence_7d == null ? <span className="font-num text-caption text-dim-2" aria-label="unknown">{"–"}</span> : (
                              <div><span className="font-num text-caption font-semibold">{Math.round(r.adherence_7d)}%</span>
                                <Bar className="mt-4" percent={r.adherence_7d} fill="bg-ink" label={t("roster.adherence_label", { n: Math.round(r.adherence_7d) })} /></div>)}
                          </td>
                          <td className="px-10 py-14">{r.open_flags == null ? <span className="font-num text-caption text-dim-2" aria-label="unknown">{"\u2013"}</span> : r.open_flags > 0 ? <Badge tone="check">{t("roster.flags_n", { n: r.open_flags })}</Badge> : <span className="font-sans text-caption text-dim-2">{t("roster.flags_none")}</span>}</td>
                          <td className="whitespace-nowrap px-10 py-14 font-sans text-caption text-ink">{r.access.until ? t("roster.access_until", { time: (new Date(r.access.until).toDateString() === new Date().toDateString() ? fmtTime(r.access.until, lang) : fmtDate(r.access.until, lang)) }) : t("roster.access_active")}</td>
                        </>
                      ) : (
                        <td colSpan={5} className="px-10 py-14"><Badge tone="unknown">{t("roster.ended")}</Badge><Helper className="mt-4">{t("roster.ended_help")}</Helper></td>
                      )}
                      <td className="px-10 py-14">
                        <span className="flex flex-col items-end gap-8">
                          <Link href={`/patients/${r.patient_id}`} className="inline-flex items-center whitespace-nowrap rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.open_chart")}</Link>
                          <Button variant="ghost" onClick={() => setTarget(r)}>{t("update.action")}</Button>
                        </span>
                      </td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div>
        </Panel>)}

      {shown.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-14 p-0 md:hidden">
          {shown.map((r) => {
            const active = r.access.active;
            return (
              <li key={r.patient_id}>
                <Panel>
                  <div className="flex items-center gap-12">
                    <span aria-hidden className="grid h-chip w-chip flex-none place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(r.name ?? "?").slice(0, 1)}</span>
                    <Link href={`/patients/${r.patient_id}`} className="min-w-0 [overflow-wrap:anywhere] font-sans text-body font-semibold text-ink no-underline">{r.name ?? r.patient_id.slice(0, 8)}{active && r.age != null && <span className="ml-8 font-normal text-dim-2">{t("desk.age", { age: r.age })}</span>}</Link>
                  </div>
                  {active ? (
                    <>
                      <p className="m-0 mt-12 flex flex-wrap items-center gap-8 font-sans text-caption text-dim-2">{t("roster.col.synced")}:
                        {r.last_synced_at ? <><span className="text-ink">{timeAgo(r.last_synced_at, lang)}</span>{isStale(r.last_synced_at) && <Badge tone="draft">{t("roster.stale")}</Badge>}</> : <Badge tone="unknown">{t("roster.never")}</Badge>}</p>
                      <span className="mt-12 grid grid-cols-2 gap-8">{VITALS.map(([k, lk]) => <VitalChip key={k} label={t(lk)} v={r.vitals?.[k]} lang={lang} />)}</span>
                      <p className="m-0 mt-12 flex flex-wrap items-center gap-10 font-sans text-caption text-dim-2">
                        <span>{t("roster.col.adherence")}: <span className="font-num font-semibold text-ink">{r.adherence_7d == null ? "\u2013" : `${Math.round(r.adherence_7d)}%`}</span></span>
                        {r.open_flags != null && r.open_flags > 0 && <Badge tone="check">{t("roster.flags_n", { n: r.open_flags })}</Badge>}
                      </p>
                      {r.access.until && <Helper className="mt-6">{t("roster.access_until", { time: new Date(r.access.until).toDateString() === new Date().toDateString() ? fmtTime(r.access.until, lang) : fmtDate(r.access.until, lang) })}</Helper>}
                    </>
                  ) : (
                    <div className="mt-12"><Badge tone="unknown">{t("roster.ended")}</Badge><Helper className="mt-4">{t("roster.ended_help")}</Helper></div>
                  )}
                  <div className="mt-14 flex gap-10">
                    <Link href={`/patients/${r.patient_id}`} className="inline-flex min-h-44 flex-1 items-center justify-center rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline">{t("desk.open_chart")}</Link>
                    <Button variant="ghost" className="min-h-44 flex-1" onClick={() => setTarget(r)}>{t("update.action")}</Button>
                  </div>
                </Panel>
              </li>);
          })}
        </ul>)}
      <div className="mt-22 flex items-center gap-12"><Nirmaya state={rows && rows.length ? "idle" : "sleeping"} size={64} /><Helper>{t("roster.footnote")}</Helper></div>
      {target && <SendUpdateModal open patientId={target.patient_id} patientName={target.name} onClose={() => setTarget(null)} />}
    </div>
  );
}

export default function PatientsPage() {
  return <Suspense fallback={null}><Roster /></Suspense>;
}
