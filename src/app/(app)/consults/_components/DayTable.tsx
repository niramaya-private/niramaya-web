"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { Avatar } from "@/components/app/primitives";
import { about, lasted, type Item } from "./data";

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const PER_DAY = 12;
const RECENT_DAYS = 3;

interface Group { patient: string; items: Item[] }
interface Day { key: number; label: string; groups: Group[] }

/** Consults in a day, one row per patient: the same patient several times that day folds into "3 consults". */
function byDay(items: Item[], lang: string, t: (k: string) => string): Day[] {
  const today = startOfDay(new Date());
  const days: Day[] = [];
  for (const i of items) {
    const d0 = startOfDay(new Date(i.started_at));
    let day = days.find((x) => x.key === d0);
    if (!day) {
      day = { key: d0, label: d0 === today ? t("assistant.history.today") : d0 === today - DAY ? t("assistant.history.yesterday") : new Date(i.started_at).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" }), groups: [] };
      days.push(day);
    }
    const g = day.groups.find((x) => x.patient === i.patient_id);
    if (g) g.items.push(i); else day.groups.push({ patient: i.patient_id, items: [i] });
  }
  return days;
}

function Status({ i }: { i: Item }) {
  const { t } = useT();
  if (!i.loaded) return <span className="font-sans text-caption text-dim-2">{"…"}</span>;
  const [label, cls] = i.state === "active" ? [t("consult.status.active"), "bg-pine-2"] : i.state === "review" ? [t("chart.state.draft"), "border-hair border-dashed border-dim"] : [t("chart.state.confirmed"), "bg-pine-2"];
  return <span className="inline-flex items-center gap-8 font-sans text-caption font-medium text-ink"><span aria-hidden className={cn("block h-[8px] w-[8px] rounded-pill", cls)} />{label}</span>;
}

function Row({ i, onOpen, nested = false, count = 0, open = false, onToggle }: { i: Item; onOpen: (i: Item) => void; nested?: boolean; count?: number; open?: boolean; onToggle?: () => void }) {
  const { t, lang } = useT();
  const time = new Date(i.started_at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
  const line = about(i);
  return (
    <li className="border-b border-rule last:border-b-0">
      <button type="button" data-row onClick={() => (count > 1 && onToggle ? onToggle() : onOpen(i))} aria-expanded={count > 1 ? open : undefined}
        className="grid h-[56px] w-full grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_150px_120px] items-center gap-14 bg-transparent px-14 text-left transition-colors duration-hover ease-out hover:bg-[color-mix(in_srgb,var(--mint)_12%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--mint)_12%,transparent)]">
        <span className={cn("flex min-w-0 items-center gap-12", nested && "pl-[24px]")}>
          {!nested && <Avatar name={i.patient_name ?? "?"} seed={i.patient_id} size={32} />}
          <span className="truncate font-sans text-body-s font-semibold text-ink">{nested ? time : i.patient_name ?? "?"}</span>
          {count > 1 && <span className="flex flex-none items-center gap-4 rounded-pill bg-ink-wash px-8 py-[1px] font-sans text-caption font-medium text-dim-2">{t("consults.n_consults", { n: count })}<Icon name="chevronDown" size={11} className={cn("transition-transform duration-hover", open && "rotate-180")} /></span>}
        </span>
        <span className={cn("truncate font-sans text-body-s", line ? "text-ink" : "text-dim-2")}>{count > 1 ? "" : line || (i.loaded ? t("consults.no_notes") : "…")}</span>
        <span className="font-sans text-caption text-dim-2">{count > 1 ? "" : t("consults.time", { time, d: lasted(i.minutes) })}</span>
        <span>{count > 1 ? null : <Status i={i} />}</span>
      </button>
    </li>
  );
}

/** A table of consults grouped by day with a sticky day label, three recent days open and the rest folded under Earlier. */
export function DayTable({ items, onOpen }: { items: Item[]; onOpen: (i: Item) => void }) {
  const { t, lang } = useT();
  const [more, setMore] = useState<Record<number, boolean>>({});
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [earlier, setEarlier] = useState(false);
  const days = byDay(items, lang, t);
  const recent = days.slice(0, RECENT_DAYS), old = days.slice(RECENT_DAYS);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const els = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[data-row]"));
    const at = els.indexOf(document.activeElement as HTMLElement);
    const next = els[at + (e.key === "ArrowDown" ? 1 : -1)];
    if (next) { next.focus(); e.preventDefault(); }
  };

  const renderDay = (d: Day) => {
    const shown = more[d.key] ? d.groups : d.groups.slice(0, PER_DAY);
    return (
      <section key={d.key} aria-label={d.label}>
        <h3 className="sticky top-0 z-[1] m-0 bg-bg px-14 py-8 font-sans text-caption font-semibold text-dim-2">{d.label}</h3>
        <ul className="m-0 list-none rounded-panel border-hair border-rule bg-surface p-0">
          {shown.map((g) => {
            const key = `${d.key}-${g.patient}`;
            if (g.items.length === 1) return <Row key={key} i={g.items[0]} onOpen={onOpen} />;
            const open = openGroup === key;
            return (
              <li key={key} className="list-none">
                <ul className="m-0 list-none p-0">
                  <Row i={g.items[0]} onOpen={onOpen} count={g.items.length} open={open} onToggle={() => setOpenGroup(open ? null : key)} />
                  {open && g.items.map((x) => <Row key={x.id} i={x} onOpen={onOpen} nested />)}
                </ul>
              </li>);
          })}
        </ul>
        {d.groups.length > PER_DAY && !more[d.key] && <button type="button" onClick={() => setMore((p) => ({ ...p, [d.key]: true }))} className="mt-6 rounded-xs bg-transparent px-14 font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("consults.more", { n: d.groups.length - PER_DAY })}</button>}
      </section>
    );
  };

  return (
    <div onKeyDown={onKeyDown} className="flex flex-col gap-18">
      {recent.map(renderDay)}
      {old.length > 0 && (
        <div>
          <button type="button" aria-expanded={earlier} onClick={() => setEarlier((v) => !v)} className="inline-flex items-center gap-6 rounded-pill border-hair border-line bg-surface px-[16px] py-8 font-sans text-body-s font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash">
            {t("consults.earlier", { n: old.reduce((n, d) => n + d.groups.reduce((m, g) => m + g.items.length, 0), 0) })}<Icon name="chevronDown" size={13} className={cn("transition-transform duration-hover", earlier && "rotate-180")} />
          </button>
          {earlier && <div className="mt-14 flex flex-col gap-18">{old.map(renderDay)}</div>}
        </div>)}
    </div>
  );
}
