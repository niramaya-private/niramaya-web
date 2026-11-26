"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import type { Appt } from "@/lib/types";
import { Badge, Button } from "@/components/ui";
import { Helper, Panel, PanelHeader, Row, RowName, Skeleton } from "@/components/app/primitives";

export interface Waiter { patient_id: string; name: string; since: number; reason?: string | null; age?: number | null; live: boolean }
export interface ActiveConsult { id: string; patient_id: string; patient_name: string | null; started_at: string }

const hhmm = (iso: string | number, lang: string) => new Date(iso).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
const initial = (name: string) => (name.trim()[0] ?? "?");
const avatar = "grid h-chip w-chip flex-none place-items-center rounded-pill bg-ink-wash font-sans text-caption font-semibold uppercase text-pine";
const linkBtn = "inline-flex items-center rounded-pill px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash";

function Loading() {
  return <div className="flex flex-col gap-14 py-6">{[0, 1].map((i) => <Skeleton key={i} className="h-[34px] w-full" />)}</div>;
}

export function WaitingList({ waiters, ready, now, busy, onStart }: { waiters: Waiter[]; ready: boolean; now: number; busy: boolean; onStart: (id: string) => void }) {
  const { t, lang } = useT();
  return (
    <Panel aria-label={t("desk.waiting")}>
      <PanelHeader title={t("desk.waiting")} meta={ready ? waiters.length : undefined} />
      {!ready ? <Loading /> : waiters.length === 0 ? <Helper>{t("desk.waiting_empty")}</Helper> : (
        <div>
          {waiters.map((w) => (
            <Row key={w.patient_id} className={w.live ? "reveal-in" : undefined}>
              <span aria-hidden className={avatar}>{initial(w.name)}</span>
              <RowName name={w.name} href={`/patients/${w.patient_id}`}
                sub={[w.age ? t("desk.age", { age: w.age }) : null, w.reason, t("desk.since", { time: hhmm(w.since, lang) })].filter(Boolean).join(" · ")} />
              <span className="flex items-center gap-8">
                <span className="mr-6 whitespace-nowrap font-sans text-caption font-medium text-dim-2">{t("desk.minutes_waiting", { n: Math.max(0, Math.round((now - w.since) / 60000)) })}</span>
                <Link href={`/patients/${w.patient_id}`} className={linkBtn}>{t("desk.open_chart")}</Link>
                <Button disabled={busy} onClick={() => onStart(w.patient_id)}>{t("desk.start_consult")}</Button>
              </span>
            </Row>))}
        </div>)}
    </Panel>
  );
}

const SHOWN = 6;

export function InProgressList({ rows }: { rows: ActiveConsult[] | null }) {
  const { t, lang } = useT();
  const newest = rows ? [...rows].sort((a, b) => b.started_at.localeCompare(a.started_at)) : null;
  return (
    <Panel aria-label={t("desk.inprogress")}>
      <PanelHeader title={t("desk.inprogress")} meta={newest ? newest.length : undefined} />
      {!newest ? <Loading /> : newest.length === 0 ? <Helper>{t("desk.inprogress_empty")}</Helper> : (
        <>
          <div>
            {newest.slice(0, SHOWN).map((c) => (
              <Row key={c.id}>
                <span aria-hidden className={avatar}>{initial(c.patient_name ?? "?")}</span>
                <RowName name={c.patient_name ?? "?"} href={`/consults/${c.id}`} sub={t("desk.started_at", { time: hhmm(c.started_at, lang) })} />
                <Link href={`/consults/${c.id}`} className="inline-flex items-center rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.resume")}</Link>
              </Row>))}
          </div>
          {newest.length > SHOWN && (
            <Link href="/consults?status=active" className="mt-10 self-start rounded-xs font-sans text-caption font-semibold text-ink underline underline-offset-[3px]">{t("desk.show_all", { n: newest.length })}</Link>)}
        </>)}
    </Panel>
  );
}

const TONE = { booked: "neutral", checked_in: "confirmed", done: "neutral", no_show: "unknown", cancelled: "unknown" } as const;

export function TodayList({ queue }: { queue: Appt[] | null }) {
  const { t, lang } = useT();
  return (
    <Panel aria-label={t("desk.queue")} className="h-full">
      <PanelHeader title={t("desk.queue")} meta={queue?.length ?? undefined} />
      {queue === null ? <Loading /> : queue.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
        <ul className="m-0 flex list-none flex-col p-0">
          {queue.map((a) => (
            <li key={a.id} className="flex items-center gap-12 border-b border-rule py-12 last:border-b-0">
              <span className="w-[4.6rem] flex-none font-sans text-caption font-medium text-dim-2">{hhmm(a.starts_at, lang)}</span>
              <span className="min-w-0 flex-1">
                <Link href={`/patients/${a.patient_id}`} className="block truncate font-sans text-body-s font-semibold text-ink no-underline hover:underline" title={a.patient_name ?? undefined}>{a.patient_name ?? "?"}</Link>
                {a.reason && <span className="block truncate font-sans text-caption text-dim-2" title={a.reason}>{a.reason}</span>}
              </span>
              <Badge tone={TONE[a.status as keyof typeof TONE] ?? "neutral"}>{t(`desk.appt.status.${a.status}`)}</Badge>
            </li>))}
        </ul>)}
    </Panel>
  );
}
