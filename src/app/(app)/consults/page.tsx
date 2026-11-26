"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Avatar, Skeleton } from "@/components/app/primitives";
import { appendText, DictateButton } from "@/components/app/DictateButton";

interface Row { id: string; patient_id: string; patient_name: string | null; status: "active" | "ended"; source: string; language: string | null; started_at: string; ended_at: string | null }
interface Detail { draft: { status: string; data: { complaints: string[]; medicines: { name: string; action?: string }[] } } | null }

const STATUS = ["all", "active", "ended"] as const;
const RANGE = ["all", "today", "week", "month"] as const;
const SORT = ["newest", "oldest", "longest"] as const;
const PAGE = 20;
const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const minutesOf = (r: Row) => Math.max(0, Math.round(((r.ended_at ? new Date(r.ended_at).getTime() : Date.now()) - new Date(r.started_at).getTime()) / 60000));
function lasted(min: number) { return min >= 60 ? (min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`) : `${min} min`; }

function List() {
  const { t, err, lang } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const status = (STATUS as readonly string[]).includes(sp.get("status") ?? "") ? (sp.get("status") as (typeof STATUS)[number]) : "all";
  const range = (RANGE as readonly string[]).includes(sp.get("range") ?? "") ? (sp.get("range") as (typeof RANGE)[number]) : "all";
  const sort = (SORT as readonly string[]).includes(sp.get("sort") ?? "") ? (sp.get("sort") as (typeof SORT)[number]) : "newest";
  const withMeds = sp.get("meds") === "1";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [details, setDetails] = useState<Record<string, Detail | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false });
    setShown(PAGE);
  };

  const load = useCallback(() => {
    setError(null);
    api<Row[]>("/api/consults?limit=100").then((r) => {
      setRows(r.data);
      // The complaint and the medicines live in each consult's notes: read them for the rows, a few at a time.
      r.data.forEach((c) => api<Detail>(`/api/consults/${c.id}`).then((d) => setDetails((p) => ({ ...p, [c.id]: d.data }))).catch(() => setDetails((p) => ({ ...p, [c.id]: null }))));
    }).catch((x) => setError(err(x)));
  }, [err]);
  useEffect(() => { load(); }, [load]);

  const all = useMemo(() => rows ?? [], [rows]);
  const filtered = useMemo(() => {
    const today = startOfDay(new Date());
    const needle = q.trim().toLowerCase();
    const meds = (r: Row) => details[r.id]?.draft?.data.medicines.filter((m) => m.action !== "stop").length ?? 0;
    const list = all.filter((r) => {
      const at = new Date(r.started_at).getTime();
      const complaint = details[r.id]?.draft?.data.complaints.join(" ") ?? "";
      return (status === "all" || r.status === status)
        && (range === "all" || (range === "today" ? at >= today : range === "week" ? at >= today - 6 * DAY : at >= today - 29 * DAY))
        && (!needle || `${r.patient_name ?? ""} ${complaint}`.toLowerCase().includes(needle))
        && (!withMeds || meds(r) > 0);
    });
    return list.sort((a, b) => sort === "longest" ? minutesOf(b) - minutesOf(a) : sort === "oldest" ? a.started_at.localeCompare(b.started_at) : b.started_at.localeCompare(a.started_at));
  }, [all, details, q, status, range, sort, withMeds]);

  const visible = filtered.slice(0, shown);
  const groups = useMemo(() => {
    const today = startOfDay(new Date());
    const out: { key: string; label: string; rows: Row[] }[] = [];
    for (const r of visible) {
      const d0 = startOfDay(new Date(r.started_at));
      const label = d0 === today ? t("assistant.history.today") : d0 === today - DAY ? t("assistant.history.yesterday") : new Date(r.started_at).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
      const last = out[out.length - 1];
      if (last && last.key === String(d0)) last.rows.push(r); else out.push({ key: String(d0), label, rows: [r] });
    }
    return out;
  }, [visible, t, lang]);

  const done = all.filter((r) => r.status === "ended");
  const avg = done.length ? Math.round(done.reduce((n, r) => n + minutesOf(r), 0) / done.length) : null;
  const stats = [[all.length, "consults.stat.total"], [all.filter((r) => r.status === "active").length, "consults.stat.active"], [done.length, "consults.stat.ended"], [avg === null ? "–" : lasted(avg), "consults.stat.avg"]] as const;
  const chip = (on: boolean) => cn("rounded-pill border-hair px-12 py-6 font-sans text-caption font-medium transition-colors duration-hover ease-out", on ? "border-transparent bg-ink text-bg" : "border-rule bg-surface text-ink hover:border-pine-2 hover:bg-ink-wash");

  return (
    <div className="mx-auto w-full max-w-[1360px]">
      <header className="mb-22">
        <h1 className="m-0 font-serif text-h1 text-ink">{t("nav.consults")}</h1>
        <p className="m-0 mt-6 font-sans text-body text-dim-2">{t("consults.purpose")}</p>
      </header>
      <div className="mb-22 grid grid-cols-4 divide-x divide-[var(--rule)] rounded-panel border-hair border-rule bg-surface">
        {stats.map(([n, k]) => <div key={k} className="flex items-baseline gap-10 px-22 py-14"><span className="font-sans text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink">{n}</span><span className="font-sans text-caption text-dim-2">{t(k)}</span></div>)}
      </div>

      <div className="mb-22 flex flex-wrap items-center gap-12">
        <label className="relative block w-[min(340px,100%)]">
          <span className="sr-only">{t("consults.search")}</span>
          <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
          <input type="search" data-primary-search value={q} onChange={(e) => setParam("q", e.target.value || null)} placeholder={t("consults.search")}
            className="w-full rounded-pill border-hair border-line bg-surface py-8 pl-[40px] pr-[44px] font-sans text-body-s text-ink placeholder:text-dim" />
          <DictateButton className="absolute right-6 top-1/2 -translate-y-1/2" onText={(x) => setParam("q", appendText(q, x))} />
        </label>
        <ul className="m-0 flex list-none flex-wrap gap-6 p-0" aria-label={t("consults.filter")}>
          {STATUS.map((s) => <li key={s}><button type="button" aria-pressed={status === s} onClick={() => setParam("status", s === "all" ? null : s)} className={chip(status === s)}>{t(`consults.f.${s}`)}</button></li>)}
          <li><button type="button" aria-pressed={withMeds} onClick={() => setParam("meds", withMeds ? null : "1")} className={chip(withMeds)}>{t("consults.f.meds")}</button></li>
        </ul>
        <div className="ml-auto flex items-center gap-8">
          <div className="w-[150px]"><Select aria-label={t("consults.range")} value={range} onChange={(e) => setParam("range", e.target.value === "all" ? null : e.target.value)} className="py-8 pl-14 pr-[30px] text-body-s">{RANGE.map((r) => <option key={r} value={r}>{t(`consults.range.${r}`)}</option>)}</Select></div>
          <div className="w-[150px]"><Select aria-label={t("roster.sort")} value={sort} onChange={(e) => setParam("sort", e.target.value === "newest" ? null : e.target.value)} className="py-8 pl-14 pr-[30px] text-body-s">{SORT.map((s) => <option key={s} value={s}>{t(`consults.sort.${s}`)}</option>)}</Select></div>
        </div>
      </div>

      {error && <div className="mb-22"><ErrorNote message={error} onRetry={load} /></div>}
      {!rows && !error && <div className="flex flex-col gap-10" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[76px] w-full rounded-panel" />)}</div>}
      {rows && filtered.length === 0 && (
        <div className="flex flex-col items-center rounded-card border-hair border-dashed border-line px-22 py-44 text-center"><Nirmaya state="idle" size={96} /><p className="m-0 mt-14 font-serif text-h3 font-medium text-ink">{all.length === 0 ? t("consults.empty") : t("consults.no_match")}</p></div>)}

      {groups.map((g) => (
        <section key={g.key} className="mb-22" aria-label={g.label}>
          <h2 className="m-0 mb-8 font-sans text-caption font-semibold text-dim-2">{g.label}</h2>
          <ul className="m-0 flex list-none flex-col gap-8 p-0">
            {g.rows.map((r) => {
              const d = details[r.id];
              const complaint = d?.draft?.data.complaints.join(", ");
              const meds = d?.draft?.data.medicines.filter((m) => m.action !== "stop").length ?? 0;
              const language = r.language ? (new Intl.DisplayNames([lang], { type: "language" }).of(r.language) ?? r.language) : null;
              const t0 = new Date(r.started_at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
              return (
                <li key={r.id}>
                  <Link href={`/consults/${r.id}`} className="group flex items-center gap-[16px] rounded-panel border-hair border-rule bg-surface px-18 py-14 no-underline transition-[border-color,box-shadow] duration-hover ease-out hover:border-[color-mix(in_srgb,var(--pine-2)_35%,transparent)] hover:shadow-[0_14px_30px_-22px_rgb(4_33_29/0.35)]">
                      <Avatar name={r.patient_name ?? "?"} seed={r.patient_id} size={44} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-8"><span className="truncate font-sans text-body font-semibold text-ink">{r.patient_name ?? "?"}</span>{language && <span className="flex-none rounded-pill bg-ink-wash px-8 py-[1px] font-sans text-[12px] font-medium text-ink">{language}</span>}</span>
                        <span className={cn("mt-2 block truncate font-sans text-body-s", complaint ? "text-ink" : "text-dim-2")}>{d === undefined ? "…" : complaint || t("consults.no_notes")}</span>
                      </span>
                      <span className="hidden flex-none text-right font-sans text-caption text-dim-2 md:block"><span className="block">{t("consults.time", { time: t0, d: lasted(minutesOf(r)) })}</span>{meds > 0 && <span className="mt-2 block">{t(meds === 1 ? "consults.meds_1" : "consults.meds_n", { n: meds })}</span>}</span>
                      <span className="flex flex-none items-center gap-6">
                        {d?.draft && <span className={cn("rounded-pill border-hair px-10 py-2 font-sans text-[12px] font-medium", d.draft.status === "confirmed" ? "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_22%,transparent)] text-pine" : "border-dashed border-dim text-dim-2")}>{t(`chart.state.${d.draft.status === "confirmed" ? "confirmed" : "draft"}`)}</span>}
                        <span className={cn("rounded-pill border-hair px-10 py-2 font-sans text-[12px] font-semibold", r.status === "active" ? "border-pine-2 bg-ink text-bg" : "border-rule bg-ink-wash text-dim-2")}>{t(`consult.status.${r.status}`)}</span>
                      </span>
                  </Link>
                </li>);
            })}
          </ul>
        </section>))}

      {filtered.length > shown && <div className="flex justify-center pb-22"><button type="button" onClick={() => setShown((n) => n + PAGE)} className="rounded-pill border-hair border-line bg-surface px-22 py-10 font-sans text-body-s font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash">{t("consults.more", { n: filtered.length - shown })}</button></div>}
    </div>
  );
}

export default function ConsultsPage() {
  return <Suspense><List /></Suspense>;
}
