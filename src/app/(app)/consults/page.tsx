"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Skeleton } from "@/components/app/primitives";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { useConsults, type Item } from "./_components/data";
import { DayTable } from "./_components/DayTable";
import { ConsultPeek } from "./_components/Peek";
import { NowCard } from "./_components/Now";
import { ReviewList } from "./_components/Review";

const VIEWS = ["all", "active", "review", "done"] as const;
const RANGE = ["all", "today", "week", "month"] as const;
const SORT = ["newest", "oldest", "longest"] as const;
const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function List() {
  const { t, err } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const view = (VIEWS as readonly string[]).includes(sp.get("view") ?? "") ? (sp.get("view") as (typeof VIEWS)[number]) : "all";
  const range = (RANGE as readonly string[]).includes(sp.get("range") ?? "") ? (sp.get("range") as (typeof RANGE)[number]) : "all";
  const sort = (SORT as readonly string[]).includes(sp.get("sort") ?? "") ? (sp.get("sort") as (typeof SORT)[number]) : "newest";
  const { items, error, reload } = useConsults();
  const [peek, setPeek] = useState<Item | null>(null);
  const [filters, setFilters] = useState(false);
  const pop = useRef<HTMLDivElement>(null);

  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false });
  };
  useEffect(() => {
    if (!filters) return;
    const off = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node)) setFilters(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFilters(false); };
    document.addEventListener("mousedown", off); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); window.removeEventListener("keydown", esc); };
  }, [filters]);

  const all = useMemo(() => items ?? [], [items]);
  const matches = useMemo(() => {
    const today = startOfDay(new Date());
    const needle = q.trim().toLowerCase();
    const list = all.filter((i) => {
      const at = new Date(i.started_at).getTime();
      return (range === "all" || (range === "today" ? at >= today : range === "week" ? at >= today - 6 * DAY : at >= today - 29 * DAY))
        && (!needle || `${i.patient_name ?? ""} ${i.complaints.join(" ")} ${i.diagnosis.join(" ")}`.toLowerCase().includes(needle));
    });
    return list.sort((a, b) => sort === "longest" ? b.minutes - a.minutes : sort === "oldest" ? a.started_at.localeCompare(b.started_at) : b.started_at.localeCompare(a.started_at));
  }, [all, q, range, sort]);

  const active = matches.filter((i) => i.state === "active");
  const review = matches.filter((i) => i.state === "review");
  const done = matches.filter((i) => i.state === "done");
  const counts = { active: all.filter((i) => i.state === "active").length, review: all.filter((i) => i.state === "review").length, done: all.filter((i) => i.state === "done").length };
  const table = view === "active" ? active : view === "review" ? review : view === "done" ? done : done;
  const loadingDetails = !!items && items.some((i) => !i.loaded);
  const filtered = range !== "all" || sort !== "newest";

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <header className="mb-22 flex flex-wrap items-end justify-between gap-x-22 gap-y-14">
        <h1 className="m-0 font-serif text-h1 text-ink">{t("nav.consults")}</h1>
        <div className="flex items-center gap-10">
          <label className="relative block w-[min(320px,100%)]">
            <span className="sr-only">{t("consults.search")}</span>
            <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
            <input type="search" data-primary-search value={q} onChange={(e) => setParam("q", e.target.value || null)} placeholder={t("consults.search")}
              className="w-full rounded-pill border-hair border-line bg-surface py-8 pl-[40px] pr-[44px] font-sans text-body-s text-ink placeholder:text-dim" />
            <DictateButton className="absolute right-6 top-1/2 -translate-y-1/2" onText={(x) => setParam("q", appendText(q, x))} />
          </label>
          <div ref={pop} className="relative">
            <button type="button" aria-expanded={filters} onClick={() => setFilters((v) => !v)} className={cn("inline-flex items-center gap-6 rounded-pill border-hair px-14 py-8 font-sans text-body-s font-medium transition-colors duration-hover ease-out", filtered ? "border-pine-2 bg-ink-wash text-pine" : "border-line bg-surface text-ink hover:bg-ink-wash")}><Icon name="menu" size={14} />{t("consults.filters")}</button>
            {filters && (
              <div className="menu-in menu-in-right absolute right-0 top-[calc(100%+8px)] z-20 flex w-[260px] flex-col gap-14 rounded-[18px] border-hair border-rule bg-surface p-[16px] shadow-[0_18px_40px_-20px_rgb(4_33_29/0.4)]">
                <label className="flex flex-col gap-4 font-sans text-caption font-medium text-dim-2">{t("consults.range")}<Select value={range} onChange={(e) => setParam("range", e.target.value === "all" ? null : e.target.value)} className="py-8 pl-14 pr-[30px] text-body-s">{RANGE.map((r) => <option key={r} value={r}>{t(`consults.range.${r}`)}</option>)}</Select></label>
                <label className="flex flex-col gap-4 font-sans text-caption font-medium text-dim-2">{t("roster.sort")}<Select value={sort} onChange={(e) => setParam("sort", e.target.value === "newest" ? null : e.target.value)} className="py-8 pl-14 pr-[30px] text-body-s">{SORT.map((s) => <option key={s} value={s}>{t(`consults.sort.${s}`)}</option>)}</Select></label>
              </div>)}
          </div>
        </div>
      </header>

      <div role="tablist" aria-label={t("nav.consults")} className="mb-22 inline-flex gap-4 rounded-pill border-hair border-line bg-surface p-4">
        {VIEWS.map((v) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setParam("view", v === "all" ? null : v)} className={cn("whitespace-nowrap rounded-pill px-[18px] py-8 font-sans text-body-s transition-colors duration-hover ease-out", view === v ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>
            {t(`consults.view.${v}`)}{v !== "all" && <span className="ml-6 text-caption opacity-70">{counts[v]}</span>}
          </button>))}
      </div>

      {error != null && <div className="mb-22"><ErrorNote message={err(error)} onRetry={reload} /></div>}
      {!items && !error && <div className="flex flex-col gap-10" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[56px] w-full rounded-panel" />)}</div>}

      {items && view === "all" && active.map((i) => <NowCard key={i.id} item={i} onEnded={reload} />)}
      {items && view === "all" && !loadingDetails && <ReviewList items={review} />}

      {items && table.length === 0 && !loadingDetails && (
        <div className="flex flex-col items-center rounded-card border-hair border-dashed border-line px-22 py-44 text-center"><Nirmaya state="idle" size={96} /><p className="m-0 mt-14 font-serif text-h3 font-medium text-ink">{all.length === 0 ? t("consults.empty") : t("consults.no_match")}</p></div>)}
      {items && table.length > 0 && (
        <>
          {view === "all" && <h2 className="m-0 mb-4 font-sans text-body font-semibold text-ink">{t("consults.history")}</h2>}
          <DayTable items={table} onOpen={setPeek} />
        </>)}
      {loadingDetails && items && table.length === 0 && <div className="flex flex-col gap-10" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[56px] w-full rounded-panel" />)}</div>}

      <ConsultPeek item={peek} onClose={() => setPeek(null)} />
    </div>
  );
}

export default function ConsultsPage() {
  return <Suspense><List /></Suspense>;
}
