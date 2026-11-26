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
import { Avatar, Helper, Modal, Panel, PanelHeader, Row, RowName, Skeleton } from "@/components/app/primitives";

export interface Waiter { patient_id: string; name: string; since: number; reason?: string | null; age?: number | null; live: boolean }
export interface ActiveConsult { id: string; patient_id: string; patient_name: string | null; started_at: string }

const hhmm = (iso: string | number, lang: string) => new Date(iso).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
const LATE_MINUTES = 15;

/** How long someone has waited. Past 15 minutes it turns amber so a long wait is seen at a glance. */
export function WaitPill({ minutes }: { minutes: number }) {
  const { t } = useT();
  const late = minutes > LATE_MINUTES;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-pill border-hair px-10 py-2 font-sans text-caption font-medium", late ? "sev-check" : "border-rule bg-ink-wash text-dim-2")}>
      {t("desk.minutes_waiting", { n: minutes })}
    </span>
  );
}

const rowHover = "-mx-12 px-12 transition-colors duration-hover ease-out hover:bg-[color-mix(in_srgb,var(--ink-wash)_55%,transparent)]";
const linkBtn = "inline-flex items-center rounded-pill px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash";

function Loading() {
  return <div className="flex flex-col gap-14 py-6">{[0, 1].map((i) => <Skeleton key={i} className="h-[34px] w-full" />)}</div>;
}

export function WaitingList({ waiters, ready, now, busy, onStart }: { waiters: Waiter[]; ready: boolean; now: number; busy: boolean; onStart: (id: string) => void }) {
  const { t } = useT();
  return (
    <Panel aria-label={t("desk.waiting")}>
      <PanelHeader title={t("desk.waiting")} meta={ready ? waiters.length : undefined} />
      {!ready ? <Loading /> : waiters.length === 0 ? <Helper>{t("desk.waiting_empty")}</Helper> : (
        <div>
          {waiters.map((w) => (
            <Row key={w.patient_id} className={cn(rowHover, w.live && "reveal-in")}>
              <Avatar name={w.name} />
              <RowName name={w.name} href={`/patients/${w.patient_id}`}
                sub={[w.age ? t("desk.age", { age: w.age }) : null, w.reason].filter(Boolean).join(" · ")} />
              <span className="flex items-center gap-8">
                <span className="mr-6"><WaitPill minutes={Math.max(0, Math.round((now - w.since) / 60000))} /></span>
                <Link href={`/patients/${w.patient_id}`} className={linkBtn}>{t("desk.open_chart")}</Link>
                <Button disabled={busy} onClick={() => onStart(w.patient_id)}>{t("desk.start_consult")}</Button>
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
    <Panel aria-label={t("desk.inprogress")}>
      <PanelHeader title={t("desk.inprogress")} meta={newest ? newest.length : undefined} />
      {!newest ? <Loading /> : newest.length === 0 ? <Helper>{t("desk.inprogress_empty")}</Helper> : (
        <>
          <div>
            {newest.slice(0, SHOWN).map((c) => {
              const minutes = Math.round((Date.now() - new Date(c.started_at).getTime()) / 60000);
              return (
                <Row key={c.id} className={rowHover}>
                  <Avatar name={c.patient_name ?? "?"} />
                  <RowName name={c.patient_name ?? "?"} href={`/consults/${c.id}`} sub={t("desk.started_at", { time: hhmm(c.started_at, lang) })} />
                  <span className="flex items-center gap-8">
                    <span className={cn("whitespace-nowrap rounded-pill border-hair px-10 py-2 font-sans text-caption font-medium", minutes > LONG_OPEN_MINUTES ? "sev-check" : "border-rule bg-ink-wash text-dim-2")}>{openFor(c.started_at)}</span>
                    <button type="button" onClick={() => setEnding(c)} className="rounded-pill bg-transparent px-12 py-8 font-sans text-caption font-semibold text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink">{t("desk.end")}</button>
                    <Link href={`/consults/${c.id}`} className="inline-flex items-center rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.resume")}</Link>
                  </span>
                </Row>);
            })}
          </div>
          {newest.length > SHOWN && (
            <Link href="/consults?status=active" className="mt-10 self-start rounded-xs font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("desk.show_all", { n: newest.length })}</Link>)}
        </>)}
      <Modal open={!!ending} onClose={() => setEnding(null)} title={t("desk.end_title")} className="max-w-[440px]"
        footer={<><Button variant="ghost" onClick={() => setEnding(null)}>{t("common.cancel")}</Button><Button disabled={busy} onClick={() => void end()}>{t("desk.end_go")}</Button></>}>
        {ending && <p className="m-0 font-sans text-body text-ink">{t("desk.end_body", { name: ending.patient_name ?? "?", time: openFor(ending.started_at) })}</p>}
      </Modal>
    </Panel>
  );
}

const STATUS_STYLE: Record<string, string> = {
  booked: "border-rule bg-ink-wash text-dim-2",
  checked_in: "border-pine-2 bg-[color-mix(in_srgb,var(--mint)_28%,transparent)] text-pine",
  done: "border-transparent text-dim-2",
  no_show: "border-dashed border-dim text-dim-2",
  cancelled: "border-dashed border-dim text-dim-2",
};

export function TodayList({ queue }: { queue: Appt[] | null }) {
  const { t, lang } = useT();
  return (
    <Panel aria-label={t("desk.queue")} className="h-full">
      <PanelHeader title={t("desk.queue")} meta={queue?.length ?? undefined} />
      {queue === null ? <Loading /> : queue.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
        <ul className="m-0 flex list-none flex-col p-0">
          {queue.map((a) => (
            <li key={a.id} className={cn("flex items-center gap-12 border-b border-rule py-12 last:border-b-0", rowHover)}>
              <span className="w-[4.1rem] flex-none font-sans text-caption font-medium text-dim-2">{hhmm(a.starts_at, lang)}</span>
              <span className="min-w-0 flex-1">
                <Link href={`/patients/${a.patient_id}`} className="block truncate font-sans text-body-s font-semibold text-ink no-underline hover:underline" title={a.patient_name ?? undefined}>{a.patient_name ?? "?"}</Link>
                {a.reason && <span className="block truncate font-sans text-caption text-dim-2" title={a.reason}>{a.reason}</span>}
              </span>
              <span className={cn("inline-flex flex-none items-center whitespace-nowrap rounded-pill border-hair px-10 py-2 font-sans text-[12px] font-medium", STATUS_STYLE[a.status] ?? STATUS_STYLE.booked)}>{t(`desk.appt.status.${a.status}`)}</span>
            </li>))}
        </ul>)}
    </Panel>
  );
}
