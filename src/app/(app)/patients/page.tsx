"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { isStale } from "@/lib/format";
import { useStartConsult } from "@/lib/use-start-consult";
import type { RosterRow } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui";
import { SendUpdateModal } from "@/components/SendUpdate";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Skeleton } from "@/components/app/primitives";
import { PatientCard } from "./_components/PatientCard";
import { Peek } from "./_components/Peek";

const FILTERS = ["all", "attention", "stale", "ended", "questions"] as const;
type Filter = (typeof FILTERS)[number];
const SORTS = ["synced", "name", "flags"] as const;

const needsAttention = (r: RosterRow) =>
  r.access.active && ((r.open_flags ?? 0) > 0 || !r.last_synced_at || isStale(r.last_synced_at) || Object.values(r.vitals ?? {}).some((v) => v && v.flag && v.flag !== "normal" && v.flag !== "unknown"));
const isStaleSync = (r: RosterRow) => r.access.active && (!r.last_synced_at || isStale(r.last_synced_at));

function Roster() {
  const { t, err } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const filter = (FILTERS as readonly string[]).includes(sp.get("filter") ?? "") ? (sp.get("filter") as Filter) : "all";
  const sort = (SORTS as readonly string[]).includes(sp.get("sort") ?? "") ? (sp.get("sort") as (typeof SORTS)[number]) : "synced";
  const [rows, setRows] = useState<RosterRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [update, setUpdate] = useState<RosterRow | null>(null);
  const [peek, setPeek] = useState<RosterRow | null>(null);
  const { start, busy, dialog } = useStartConsult();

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

  const all = useMemo(() => rows ?? [], [rows]);
  const counts = {
    patients: all.length,
    attention: all.filter(needsAttention).length,
    stale: all.filter(isStaleSync).length,
    questions: all.reduce((n, r) => n + (r.access.active ? r.open_flags ?? 0 : 0), 0),
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const keep = (r: RosterRow) =>
      (!needle || (r.name ?? "").toLowerCase().includes(needle)) &&
      (filter === "all" || (filter === "attention" && needsAttention(r)) || (filter === "stale" && isStaleSync(r)) || (filter === "ended" && !r.access.active) || (filter === "questions" && r.access.active && (r.open_flags ?? 0) > 0));
    const ts = (r: RosterRow) => (r.last_synced_at ? new Date(r.last_synced_at).getTime() : 0);
    return all.filter(keep).sort((a, b) =>
      sort === "name" ? (a.name ?? "").localeCompare(b.name ?? "")
      : sort === "flags" ? (b.open_flags ?? 0) - (a.open_flags ?? 0) || ts(b) - ts(a)
      : Number(b.access.active) - Number(a.access.active) || ts(b) - ts(a));
  }, [all, q, filter, sort]);

  const stat = (n: number, label: string) => <span className="flex items-baseline gap-8"><span className="font-sans text-h4 font-semibold text-ink">{n}</span><span className="font-sans text-caption text-dim-2">{label}</span></span>;

  return (
    <div className="mx-auto w-full max-w-[1360px]">
      <header className="mb-22">
        <h1 className="m-0 font-serif text-h1 text-ink">{t("nav.patients_short")}</h1>
        <p className="m-0 mt-6 font-sans text-body text-dim-2">{t("patients.purpose")}</p>
      </header>
      <div className="mb-22 grid grid-cols-4 divide-x divide-[var(--rule)] rounded-panel border-hair border-rule bg-surface">
        {([[counts.patients, "patients.stat.patients"], [counts.attention, "patients.stat.attention"], [counts.stale, "patients.stat.stale"], [counts.questions, "patients.stat.questions"]] as const).map(([n, k]) => (
          <div key={k} className="flex items-baseline gap-10 px-22 py-14"><span className="font-sans text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink">{n}</span><span className="font-sans text-caption text-dim-2">{t(k)}</span></div>))}
      </div>

      <div className="mb-22 flex flex-wrap items-center gap-14">
        <label className="relative block w-[min(240px,100%)]">
          <span className="sr-only">{t("patients.search")}</span>
          <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
          <input type="search" data-primary-search value={q} onChange={(e) => setParam("q", e.target.value || null)} placeholder={t("patients.search")}
            className="w-full rounded-pill border-hair border-line bg-surface py-8 pl-[40px] pr-[44px] font-sans text-body-s text-ink placeholder:text-dim" />
          <DictateButton className="absolute right-6 top-1/2 -translate-y-1/2" onText={(x) => setParam("q", appendText(q, x))} />
        </label>
        <ul className="m-0 flex list-none flex-wrap gap-6 p-0" aria-label={t("patients.filters")}>
          {FILTERS.map((f) => (
            <li key={f}><button type="button" aria-pressed={filter === f} onClick={() => setParam("filter", f === "all" ? null : f)}
              className={cn("rounded-pill border-hair px-12 py-6 font-sans text-caption font-medium transition-colors duration-hover ease-out", filter === f ? "border-transparent bg-ink text-bg" : "border-rule bg-surface text-ink hover:border-pine-2 hover:bg-ink-wash")}>{t(`patients.filter.${f}`)}</button></li>))}
        </ul>
        <div className="ml-auto w-[170px]">
          <Select aria-label={t("roster.sort")} value={sort} onChange={(e) => setParam("sort", e.target.value === "synced" ? null : e.target.value)} className="py-8 pl-14 pr-32 text-body-s">
            {SORTS.map((s) => <option key={s} value={s}>{t(`roster.sort.${s}`)}</option>)}
          </Select>
        </div>
      </div>

      {error && <div className="mb-22"><ErrorNote message={error} onRetry={load} /></div>}
      {!rows && !error && <ul className="m-0 grid list-none grid-cols-2 gap-18 min-[1200px]:grid-cols-3 min-[1400px]:grid-cols-4 p-0" aria-busy="true">{[0, 1, 2].map((i) => <li key={i}><Skeleton className="h-[420px] w-full rounded-panel" /></li>)}</ul>}
      {rows && shown.length === 0 && (
        <div className="flex flex-col items-center rounded-card border-hair border-dashed border-line px-22 py-44 text-center"><Nirmaya state="idle" size={96} /><p className="m-0 mt-14 font-serif text-h3 font-medium text-ink">{t("patients.empty")}</p></div>)}
      {shown.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-2 gap-18 min-[1200px]:grid-cols-3 min-[1400px]:grid-cols-4 p-0">
          {shown.map((r) => <li key={r.patient_id}><PatientCard r={r} onPeek={() => setPeek(r)} /></li>)}
        </ul>)}

      <Peek r={peek} onClose={() => setPeek(null)} onStart={(id) => void start(id)} onUpdate={(r) => setUpdate(r)} busy={busy} />
      {update && <SendUpdateModal open patientId={update.patient_id} patientName={update.name} onClose={() => setUpdate(null)} />}
      {dialog}
    </div>
  );
}

export default function PatientsPage() {
  return <Suspense fallback={null}><Roster /></Suspense>;
}
