"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { openFor } from "@/lib/use-start-consult";
import { useT } from "@/i18n";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import type { Appt } from "@/lib/types";
import { Button } from "@/components/ui";
import { Avatar, Helper, Modal, Panel, PanelHeader, Row, RowName, SidePanel, Skeleton } from "@/components/app/primitives";

export interface Waiter { patient_id: string; name: string; since: number; reason?: string | null; age?: number | null; live: boolean }
export interface ActiveConsult { id: string; patient_id: string; patient_name: string | null; started_at: string }

const hhmm = (iso: string | number, lang: string) => new Date(iso).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
const LATE_MINUTES = 15;

/** How long someone has waited. Past 15 minutes it turns amber so a long wait is seen at a glance. */
export function WaitPill({ minutes }: { minutes: number }) {
  const { t } = useT();
  const late = minutes > LATE_MINUTES;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-pill border-hair px-12 py-2 font-sans text-caption font-medium", late ? "sev-check" : "border-rule bg-ink-wash text-dim-2")}>
      {t("desk.minutes_waiting", { n: minutes })}
    </span>
  );
}

const rowHover = "-mx-12 px-12 transition-colors duration-hover ease-out hover:bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)]";
const linkBtn = "inline-flex h-32 items-center rounded-pill px-12 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash";

function Loading() {
  return <div className="flex flex-col gap-16 py-8">{[0, 1].map((i) => <Skeleton key={i} className="h-32 w-full" />)}</div>;
}

export function WaitingList({ waiters, ready, now, busy, onStart, compact = false }: { waiters: Waiter[]; ready: boolean; now: number; busy: boolean; onStart: (id: string) => void; compact?: boolean }) {
  const { t } = useT();
  return (
    <Panel aria-label={t("desk.waiting")}>
      <PanelHeader title={t("desk.waiting")} meta={ready ? waiters.length : undefined} />
      {!ready ? <Loading /> : waiters.length === 0 ? <Helper>{t("desk.waiting_empty")}</Helper> : (
        <div>
          {waiters.map((w) => (
            <Row key={w.patient_id} className={cn(rowHover, "py-8", w.live && "reveal-in")}>
              <Avatar name={w.name} seed={w.patient_id} age={w.age} size={36} />
              <RowName name={w.name} href={`/patients/${w.patient_id}`}
                sub={compact ? t("desk.minutes_waiting", { n: Math.max(0, Math.round((now - w.since) / 60000)) }) : [w.age ? t("desk.age", { age: w.age }) : null, w.reason].filter(Boolean).join(" · ")} />
              <span className="flex items-center gap-8">
                {!compact && <span className="mr-8"><WaitPill minutes={Math.max(0, Math.round((now - w.since) / 60000))} /></span>}
                {!compact && <Link href={`/patients/${w.patient_id}`} className={linkBtn}>{t("desk.open_chart")}</Link>}
                <Button size="xs" disabled={busy} onClick={() => onStart(w.patient_id)}>{t("desk.start_consult")}</Button>
              </span>
            </Row>))}
        </div>)}
    </Panel>
  );
}

const SHOWN = 6;

/** Past two hours a consult is probably left open: the time turns amber. */
const LONG_OPEN_MINUTES = 120;

export function InProgressList({ rows, onEnded }: { rows: ActiveConsult[] | null; onEnded: () => void }) {
  const { t, err, lang } = useT();
  const { showToast } = useToast();
  const [ending, setEnding] = useState<ActiveConsult | null>(null);
  const [busy, setBusy] = useState(false);
  const newest = rows ? [...rows].sort((a, b) => b.started_at.localeCompare(a.started_at)) : null;

  async function end() {
    if (!ending) return;
    setBusy(true);
    try { await api(`/api/consults/${ending.id}/end`, { method: "POST" }); setEnding(null); onEnded(); }
    catch (x) { showToast(err(x), "error"); } finally { setBusy(false); }
  }

  return (
    <Panel aria-label={t("desk.inprogress")} className="flex-1">
      <PanelHeader title={t("desk.inprogress")} meta={newest ? newest.length : undefined} />
      {!newest ? <Loading /> : newest.length === 0 ? <Helper>{t("desk.inprogress_empty")}</Helper> : (
        <>
          <div>
            {newest.slice(0, SHOWN).map((c) => {
              const minutes = Math.round((Date.now() - new Date(c.started_at).getTime()) / 60000);
              return (
                <Row key={c.id} className={cn(rowHover, "py-8")}>
                  <Avatar name={c.patient_name ?? "?"} seed={c.patient_id} size={36} />
                  <RowName name={c.patient_name ?? "?"} href={`/consults/${c.id}`} sub={t("desk.started_at", { time: hhmm(c.started_at, lang) })} />
                  <span className="flex items-center gap-8">
                    <span className={cn("whitespace-nowrap rounded-pill border-hair px-12 py-2 font-sans text-caption font-medium", minutes > LONG_OPEN_MINUTES ? "sev-check" : "border-rule bg-ink-wash text-dim-2")}>{openFor(c.started_at)}</span>
                    <button type="button" onClick={() => setEnding(c)} className="inline-flex h-32 items-center rounded-pill bg-transparent px-12 font-sans text-caption font-semibold text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink">{t("desk.end")}</button>
                    <Link href={`/consults/${c.id}`} className="inline-flex h-32 items-center rounded-pill border-panel border-ink px-16 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.resume")}</Link>
                  </span>
                </Row>);
            })}
          </div>
          {newest.length > SHOWN && (
            <Link href="/consults?status=active" className="mt-12 self-start rounded-xs font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("desk.show_all", { n: newest.length })}</Link>)}
        </>)}
      <Modal open={!!ending} onClose={() => setEnding(null)} title={t("desk.end_title")} className="max-w-narrow"
        footer={<><Button variant="ghost" onClick={() => setEnding(null)}>{t("common.cancel")}</Button><Button disabled={busy} onClick={() => void end()}>{t("desk.end_go")}</Button></>}>
        {ending && <p className="m-0 font-sans text-body text-ink">{t("desk.end_body", { name: ending.patient_name ?? "?", time: openFor(ending.started_at) })}</p>}
      </Modal>
    </Panel>
  );
}

const STATUS_STYLE: Record<string, string> = {
  booked: "border-rule bg-ink-wash text-dim-2",
  requested: "border-dashed border-dim text-dim-2",
  rescheduled: "border-dashed border-dim text-dim-2",
  confirmed: "border-rule bg-ink-wash text-dim-2",
  completed: "border-transparent text-dim-2",
  checked_in: "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_28%,transparent)] text-pine",
  done: "border-transparent text-dim-2",
  no_show: "border-dashed border-dim text-dim-2",
  cancelled: "border-dashed border-dim text-dim-2",
};

const SHOWN_TODAY = 10;
const PAST = new Set(["done", "no_show", "cancelled"]);

/** Next appointments first (still to come), then the ones already over. */
function inOrder(queue: Appt[]): Appt[] {
  const byTime = (x: Appt, y: Appt) => x.starts_at.localeCompare(y.starts_at);
  return [...queue.filter((a) => !PAST.has(a.status)).sort(byTime), ...queue.filter((a) => PAST.has(a.status)).sort(byTime)];
}

function ApptRow({ a, lang, t }: { a: Appt; lang: string; t: (k: string) => string }) {
  return (
    <li className={cn("flex items-center gap-8 border-b border-rule py-8 last:border-b-0", rowHover)}>
      <span className="w-[4rem] flex-none font-sans text-caption font-medium text-dim-2">{hhmm(a.starts_at, lang)}</span>
      <Link href={`/patients/${a.patient_id}`} className="min-w-0 flex-1 truncate font-sans text-body-s font-semibold text-ink no-underline hover:underline" title={[a.patient_name, a.reason].filter(Boolean).join(" · ")}>{a.patient_name ?? "?"}</Link>
      <span className={cn("inline-flex flex-none items-center whitespace-nowrap rounded-pill border-hair px-12 py-2 font-sans text-xs font-medium", STATUS_STYLE[a.display_status ?? a.status] ?? STATUS_STYLE.booked)}>{t(`appt.status.${a.display_status ?? "confirmed"}`)}</span>
    </li>
  );
}

export function TodayList({ queue }: { queue: Appt[] | null; now?: number }) {
  const { t, lang } = useT();
  const [all, setAll] = useState(false);
  const ordered = queue ? inOrder(queue) : null;
  return (
    <Panel aria-label={t("desk.queue")} className="h-full">
      <PanelHeader title={t("desk.queue")} meta={queue?.length ?? undefined} />
      {ordered === null ? <Loading /> : ordered.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
        <>
          <ul className="m-0 flex list-none flex-col p-0">{ordered.slice(0, SHOWN_TODAY).map((a) => <ApptRow key={a.id} a={a} lang={lang} t={t} />)}</ul>
          {ordered.length > SHOWN_TODAY && <button type="button" onClick={() => setAll(true)} className="mt-12 self-start rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("desk.see_all", { n: ordered.length })}</button>}
        </>)}
      <SidePanel open={all} onClose={() => setAll(false)} side="right" width={440} title={t("desk.queue")}>
        <ul className="m-0 list-none px-24 pb-24 pt-4">{(ordered ?? []).map((a) => <ApptRow key={a.id} a={a} lang={lang} t={t} />)}</ul>
      </SidePanel>
    </Panel>
  );
}
