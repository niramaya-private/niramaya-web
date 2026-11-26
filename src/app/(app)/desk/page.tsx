"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LiveFeed, type FeedStatus } from "@/lib/ws";
import type { Appt, LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, ErrorNote } from "@/components/ui";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { DisplayFigure, Helper, Panel, PanelHeader, Row, RowName, Skeleton } from "@/components/app/primitives";
import { ScanArea } from "./_components/ScanArea";

interface Waiter { patient_id: string; name: string; since: number; reason?: string | null; age?: number | null; live: boolean }

const hhmm = (iso: string | number) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function Desk() {
  const { t, err, lang } = useT();
  const { user } = useAuth();
  const router = useRouter();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<FeedStatus>("connecting");
  const [queue, setQueue] = useState<Appt[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [dev, setDev] = useState<{ paired: number; connected: boolean } | null>(null);

  const loadQueue = useCallback(async () => {
    try { setQueue((await api<Appt[]>("/api/appointments")).data); setError(null); } catch (x) { setError(err(x)); setQueue((q) => q ?? []); }
  }, [err]);

  const loadDevice = useCallback(async () => {
    try { setDev((await api<{ paired: number; connected: boolean }>("/api/doctor/devices")).data); } catch { setDev((d) => d ?? { paired: 0, connected: false }); }
  }, []);

  useEffect(() => {
    loadQueue(); loadDevice();
    const feed = new LiveFeed((e) => {
      if (e.type === "hello") return;
      if (e.type === "qr_scan") { setEvents((prev) => [e, ...prev].slice(0, 50)); loadQueue(); }
    }, setStatus);
    feed.start();
    const tick = setInterval(() => { setNow(Date.now()); loadDevice(); }, 30000);
    return () => { feed.stop(); clearInterval(tick); };
  }, [loadQueue, loadDevice]);

  const open = useCallback(async (code: string) => {
    setBusy(true); setScanError(null);
    try {
      const { data } = await api<{ patient_id: string }>("/api/desk/scan", { body: { qr_string: code } });
      router.push(`/patients/${data.patient_id}`);
    } catch (x) { setScanError(err(x)); } finally { setBusy(false); }
  }, [err, router]);

  async function startConsult(patientId: string) {
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ id: string }>("/api/consults", { body: { patient_id: patientId } });
      router.push(`/consults/${data.id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  // Waiting: everyone checked in today, plus live scans that the appointment list has not caught up with yet.
  const waiters: Waiter[] = (queue ?? []).filter((a) => a.status === "checked_in")
    .map((a) => ({ patient_id: a.patient_id, name: a.patient_name ?? "?", since: new Date(a.starts_at).getTime(), reason: a.reason, age: a.age, live: false }));
  const liveIds = new Set<string>();
  for (const e of events) {
    const d = e.data as { patient_id?: string; name?: string };
    if (!d.patient_id || liveIds.has(d.patient_id)) continue;
    liveIds.add(d.patient_id);
    const w = waiters.find((x) => x.patient_id === d.patient_id);
    if (w) { w.since = new Date(e.ts).getTime(); w.live = true; }
    else waiters.push({ patient_id: d.patient_id, name: d.name ?? "?", since: new Date(e.ts).getTime(), live: true });
  }
  waiters.sort((a, b) => a.since - b.since);
  const first = waiters[0];
  const minutes = first ? Math.max(0, Math.round((now - first.since) / 60000)) : 0;
  // The real desk device: heard from in the last 5 minutes. The browser's own live link says nothing about it.
  const online = !!dev?.connected;
  const statusLabel = dev === null ? "-" : dev.paired === 0 ? t("desk.device.none") : online ? t("desk.device.connected") : t("desk.device.offline");
  const deviceNote = dev === null ? "" : dev.paired === 0 ? t("desk.device.note_none") : online ? t("desk.device.note_on") : t("desk.device.note_off");
  const hour = new Date(now).getHours();
  const greet = t(hour < 12 ? "desk.greet.morning" : hour < 17 ? "desk.greet.afternoon" : "desk.greet.evening");
  const today = new Date(now).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
  const mood = waiters.length > 0 ? "listening" : online ? "idle" : "sleeping";

  return (
    <>
      <header className="mb-22 flex items-center gap-x-14 sm:gap-x-22">
        <Nirmaya state={busy ? "working" : mood} size={136} className="max-sm:!h-[96px] max-sm:!w-[96px] flex-none" />
        <div className="min-w-0">
          <p className="m-0 font-sans text-body-s text-dim-2">{today}</p>
          <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp sm:text-h1">{greet}{user?.name ? `, ${user.name}` : ""}</h1>
          <Helper className="mt-6">{waiters.length > 0 ? t("desk.waiting_sentence", { n: waiters.length }) : t("desk.nobody_sentence")}</Helper>
        </div>
      </header>

      <ScanArea online={online} statusLabel={statusLabel} busy={busy} error={scanError} onCode={open} />

      {error && <div className="mt-22"><ErrorNote message={error} onRetry={loadQueue} /></div>}

      <div className="mt-22 grid gap-22 sm:grid-cols-3">
        <Panel aria-label={t("desk.device")}>
          <PanelHeader title={t("desk.device")} />
          <DisplayFigure value={statusLabel} swash={online ? "guiltfree" : undefined} unknown={false} maxPx={52} minPx={24} />
          <Helper className="mt-8">{deviceNote}</Helper>
        </Panel>
        <Panel aria-label={t("desk.appointments_today")}>
          <PanelHeader title={t("desk.appointments_today")} />
          {queue === null ? <Skeleton className="h-[52px] w-[40%]" /> : <DisplayFigure value={String(queue.length)} swash="savings" maxPx={72} />}
        </Panel>
        <Panel aria-label={t("desk.waiting_now")}>
          <PanelHeader title={t("desk.waiting_now")} meta={first ? t("desk.minutes_first", { n: minutes }) : undefined} />
          {queue === null ? <Skeleton className="h-[52px] w-[40%]" /> : <DisplayFigure value={String(waiters.length)} swash="fixed" maxPx={72} />}
        </Panel>
      </div>

      <div className="mt-22 grid items-start gap-22 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader title={t("desk.waiting")} meta={waiters.length} />
          {waiters.length === 0 ? (
            <div className="flex items-center gap-14"><Nirmaya state={online ? "idle" : "sleeping"} size={64} /><Helper>{t("desk.waiting_empty_long")}</Helper></div>
          ) : (
            <div>
              {waiters.map((w) => (
                <Row key={w.patient_id} className={w.live ? "reveal-in" : undefined}>
                  <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{w.name.slice(0, 1)}</span>
                  <RowName name={w.name} href={`/patients/${w.patient_id}`}
                    sub={[w.age ? t("desk.age", { age: w.age }) : null, w.reason, t("desk.since", { time: hhmm(w.since) })].filter(Boolean).join(" · ")} />
                  <span className="flex flex-wrap justify-end gap-8 max-sm:col-span-full max-sm:justify-start">
                    <Button disabled={busy} onClick={() => startConsult(w.patient_id)}>{t("desk.start_consult")}</Button>
                    <Link href={`/patients/${w.patient_id}`} className="inline-flex items-center rounded-pill border-panel border-ink px-14 py-8 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash max-sm:min-h-44">{t("desk.open_chart")}</Link>
                  </span>
                </Row>))}
            </div>)}
        </Panel>
        <Panel>
          <PanelHeader title={t("desk.queue")} meta={queue?.length ?? undefined} />
          {queue === null ? <Skeleton className="h-[96px] w-full" /> : queue.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
            <div>{queue.map((a) => (
              <Row key={a.id}>
                <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-rule font-num text-micro">{hhmm(a.starts_at)}</span>
                <RowName name={a.patient_name ?? "?"} href={`/patients/${a.patient_id}`} sub={a.reason ?? undefined} />
                <Badge tone={a.status === "checked_in" ? "confirmed" : a.status === "booked" ? "neutral" : "draft"}>{t(`desk.appt.status.${a.status}`)}</Badge>
              </Row>))}</div>)}
        </Panel>
      </div>
    </>
  );
}
