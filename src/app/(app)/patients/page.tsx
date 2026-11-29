"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { isStale } from "@/lib/format";
import type { RosterRow } from "@/lib/types";
import { useT } from "@/i18n";
import { ErrorNote } from "@/components/ui";
import { Select } from "@/components/app/form";
import { EmptyBox, FilterChip, PageHeader, PageShell, SearchField, Skeleton, Stack, StatStrip } from "@/components/app/primitives";
import { PatientCard } from "./_components/PatientCard";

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
  const onlyRaw = sp.get("only") ?? "";
  const only = useMemo(() => onlyRaw.split(",").filter(Boolean), [onlyRaw]);
  const why = sp.get("why") ?? "";
  const sort = (SORTS as readonly string[]).includes(sp.get("sort") ?? "") ? (sp.get("sort") as (typeof SORTS)[number]) : "synced";
  const [rows, setRows] = useState<RosterRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      (only.length === 0 || only.includes(r.patient_id)) &&
      (!needle || (r.name ?? "").toLowerCase().includes(needle)) &&
      (filter === "all" || (filter === "attention" && needsAttention(r)) || (filter === "stale" && isStaleSync(r)) || (filter === "ended" && !r.access.active) || (filter === "questions" && r.access.active && (r.open_flags ?? 0) > 0));
    const ts = (r: RosterRow) => (r.last_synced_at ? new Date(r.last_synced_at).getTime() : 0);
    return all.filter(keep).sort((a, b) =>
      sort === "name" ? (a.name ?? "").localeCompare(b.name ?? "")
      : sort === "flags" ? (b.open_flags ?? 0) - (a.open_flags ?? 0) || ts(b) - ts(a)
      : Number(b.access.active) - Number(a.access.active) || ts(b) - ts(a));
  }, [all, q, filter, sort, only]);

  const GRID = "m-0 grid list-none grid-cols-2 gap-24 p-0 min-[1100px]:grid-cols-3 min-[1600px]:grid-cols-4";

  return (
    <PageShell>
      <PageHeader title={t("nav.patients_short")} />
      <Stack>
        <StatStrip items={[
          { n: counts.patients, label: t("patients.stat.patients") }, { n: counts.attention, label: t("patients.stat.attention") },
          { n: counts.stale, label: t("patients.stat.stale") }, { n: counts.questions, label: t("patients.stat.questions") },
        ]} />

        {only.length > 0 && (
          <div className="flex items-center gap-12 rounded-pill border-hair border-rule bg-ink-wash px-16 py-8 font-sans text-body-s text-ink">
            <span>{t("patients.only", { n: only.length, why: t(`attention.tile.${why}`) })}</span>
            <button type="button" className="rounded-xs bg-transparent p-0 font-semibold text-ink underline underline-offset-4" onClick={() => { const n = new URLSearchParams(sp.toString()); n.delete("only"); n.delete("why"); router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false }); }}>{t("patients.only_clear")}</button>
          </div>)}

        <div className="flex flex-col gap-12">
          <div className="flex items-center justify-between gap-16">
            <SearchField label={t("patients.search")} value={q} onChange={(v) => setParam("q", v || null)} />
            <div className="w-[180px]">
              <Select aria-label={t("roster.sort")} value={sort} onChange={(e) => setParam("sort", e.target.value === "synced" ? null : e.target.value)}>
                {SORTS.map((s) => <option key={s} value={s}>{t(`roster.sort.${s}`)}</option>)}
              </Select>
            </div>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("patients.filters")}>
            {FILTERS.map((f) => <li key={f}><FilterChip active={filter === f} onClick={() => setParam("filter", f === "all" ? null : f)}>{t(`patients.filter.${f}`)}</FilterChip></li>)}
          </ul>
        </div>

        {error && <ErrorNote message={error} onRetry={load} />}
        {!rows && !error && <ul className={GRID} aria-busy="true">{[0, 1, 2, 3].map((i) => <li key={i}><Skeleton className="h-card w-full rounded-panel" /></li>)}</ul>}
        {rows && shown.length === 0 && <EmptyBox title={t("patients.empty")} />}
        {shown.length > 0 && <ul className={GRID}>{shown.map((r) => <li key={r.patient_id} className="flex"><PatientCard r={r} /></li>)}</ul>}
      </Stack>

    </PageShell>
  );
}

export default function PatientsPage() {
  return <Suspense fallback={null}><Roster /></Suspense>;
}
