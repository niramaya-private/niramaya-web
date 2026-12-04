"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { EmptyBox, PageHeader, PageShell, PillTabs, SearchField, SectionHead, Skeleton, Stack } from "@/components/app/primitives";
import { MENU_PANEL, TRIGGER, TRIGGER_ON } from "@/lib/overlay-styles";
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

  const actions = (
    <>
      <SearchField label={t("consults.search")} value={q} onChange={(v) => setParam("q", v || null)} className="w-[280px]" />
      <div ref={pop} className="relative">
        <button type="button" aria-expanded={filters} onClick={() => setFilters((v) => !v)} className={cn(TRIGGER, filtered ? TRIGGER_ON : "")}><Icon name="menu" size={16} />{t("consults.filters")}</button>
        {filters && (
          <div className={cn(MENU_PANEL, "menu-in menu-in-right absolute right-0 top-[calc(100%+8px)] z-20 flex w-[280px] flex-col gap-16 p-16")}>
            <label className="flex flex-col gap-4 font-sans text-caption font-medium text-dim-2">{t("consults.range")}<Select value={range} onChange={(e) => setParam("range", e.target.value === "all" ? null : e.target.value)}>{RANGE.map((r) => <option key={r} value={r}>{t(`consults.range.${r}`)}</option>)}</Select></label>
            <label className="flex flex-col gap-4 font-sans text-caption font-medium text-dim-2">{t("roster.sort")}<Select value={sort} onChange={(e) => setParam("sort", e.target.value === "newest" ? null : e.target.value)}>{SORT.map((s) => <option key={s} value={s}>{t(`consults.sort.${s}`)}</option>)}</Select></label>
          </div>)}
      </div>
    </>
  );

  return (
    <PageShell width="reading">
      <PageHeader title={t("nav.consults")} actions={actions}
        tabs={<PillTabs label={t("nav.consults")} value={view} onChange={(v) => setParam("view", v === "all" ? null : v)} items={VIEWS.map((v) => ({ value: v, label: t(`consults.view.${v}`), count: v === "all" ? undefined : counts[v] }))} />} />
      <Stack>
        {error != null && <ErrorNote message={err(error)} onRetry={reload} />}
        {!items && !error && <div className="flex flex-col gap-8" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-56 w-full rounded-panel" />)}</div>}

        {items && view === "all" && active.map((i) => <NowCard key={i.id} item={i} onEnded={reload} />)}
        {items && view === "all" && !loadingDetails && <ReviewList items={review} />}

        {items && table.length === 0 && !loadingDetails && <EmptyBox title={all.length === 0 ? t("consults.empty") : t("consults.no_match")} />}
        {items && table.length > 0 && (
          <section aria-label={t("consults.history")}>
            {view === "all" && <SectionHead title={t("consults.history")} />}
            <DayTable items={table} onOpen={setPeek} />
          </section>)}
        {loadingDetails && items && table.length === 0 && <div className="flex flex-col gap-8" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 w-full rounded-panel" />)}</div>}
      </Stack>

      <ConsultPeek item={peek} onClose={() => setPeek(null)} />
    </PageShell>
  );
}

export default function ConsultsPage() {
  return <Suspense><List /></Suspense>;
}
