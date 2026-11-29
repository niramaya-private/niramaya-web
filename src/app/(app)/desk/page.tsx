"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLiveEvents } from "@/lib/live";
import { useStartConsult } from "@/lib/use-start-consult";
import type { Appt, LiveEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { ErrorNote } from "@/components/ui";
import { PageHeader, PageShell } from "@/components/app/primitives";
import { useAttention } from "@/lib/attention";
import { Attention } from "./_components/Attention";
import { type Arrival } from "./_components/Arrival";
import { CheckIn, type DeviceState } from "./_components/CheckIn";
import { FigureCards } from "./_components/FigureCards";
import { InProgressList, TodayList, WaitingList, type ActiveConsult, type Waiter } from "./_components/Lists";

export default function Desk() {
  const { t, err, lang } = useT();
  const { user } = useAuth();
  const router = useRouter();
  const [queue, setQueue] = useState<Appt[] | null>(null);
  const [active, setActive] = useState<ActiveConsult[] | null>(null);
  const [live, setLive] = useState<LiveEvent[]>([]);
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [error, setError] = useState<string | null>(null);
  const att = useAttention();
  const { start: startConsult, busy, error: startError, dialog } = useStartConsult();
  const [now, setNow] = useState(() => Date.now());
  const [dev, setDev] = useState<{ paired: number; connected: boolean } | null>(null);

  const loadQueue = useCallback(async () => {
    try { setQueue((await api<Appt[]>("/api/appointments")).data); setError(null); } catch (x) { setError(err(x)); setQueue((q) => q ?? []); }
  }, [err]);
  const loadActive = useCallback(async () => {
    try { setActive((await api<ActiveConsult[]>("/api/consults?status=active")).data); } catch { setActive((a) => a ?? []); }
  }, []);
  const loadDevice = useCallback(async () => {
    try { setDev((await api<{ paired: number; connected: boolean }>("/api/doctor/devices")).data); } catch { setDev((d) => d ?? { paired: 0, connected: false }); }
  }, []);

  useEffect(() => {
    loadQueue(); loadActive(); loadDevice();
    const tick = setInterval(() => { setNow(Date.now()); loadDevice(); loadActive(); }, 30000);
    return () => clearInterval(tick);
  }, [loadQueue, loadActive, loadDevice]);

  // The shell's one socket feeds this page: a scan fills the arrival card, an appointment or consult change refetches the lists.
  useLiveEvents((e) => {
    if (e.type === "appointment.update" || e.type === "resync") loadQueue();
    if (e.type === "consult_started" || e.type === "consult_ended" || e.type === "resync") loadActive();
    if (e.type !== "qr_scan") return;
    const d = e.data as unknown as Arrival;
    if (!d.patient_id) return;
    setLive((prev) => [e, ...prev].slice(0, 50));
    setArrival((cur) => (cur?.patient_id === d.patient_id ? { ...cur, ...d } : d));
    loadQueue();
  });

  // A camera scan answers with the patient; the live event follows with the language and the device. Both land in the same card.
  const scanned = useCallback((a: Arrival) => { setArrival((cur) => (cur?.patient_id === a.patient_id ? { ...cur, ...a } : a)); loadQueue(); }, [loadQueue]);

  // Waiting: everyone checked in today, plus live scans the appointment list has not caught up with yet.
  const waiters: Waiter[] = (queue ?? []).filter((a) => a.status === "checked_in")
    .map((a) => ({ patient_id: a.patient_id, name: a.patient_name ?? "?", since: new Date(a.starts_at).getTime(), reason: a.reason, age: a.age, live: false }));
  const seen = new Set<string>();
  for (const e of live) {
    const d = e.data as { patient_id?: string; name?: string };
    if (!d.patient_id || seen.has(d.patient_id)) continue;
    seen.add(d.patient_id);
    const w = waiters.find((x) => x.patient_id === d.patient_id);
    if (w) { w.since = new Date(e.ts).getTime(); w.live = true; }
    else waiters.push({ patient_id: d.patient_id, name: d.name ?? "?", since: new Date(e.ts).getTime(), live: true });
  }
  waiters.sort((a, b) => a.since - b.since);
  const first = waiters[0];

  // The real desk device: heard from in the last 5 minutes.
  const device: DeviceState = dev === null ? null : dev.paired === 0 ? "none" : dev.connected ? "connected" : "offline";
  const deviceLabel = device === "none" ? t("desk.device.none") : device === "connected" ? t("desk.device.connected") : t("desk.device.offline");
  const hour = new Date(now).getHours();
  const greet = t(hour < 12 ? "desk.greet.morning" : hour < 17 ? "desk.greet.afternoon" : "desk.greet.evening");
  const today = new Date(now).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });

  return (
    <PageShell dock={false}>
      <PageHeader title={`${greet}${user?.name ? `, ${user.name}` : ""}`} meta={today} />

      {(error || startError) && <div className="mb-24"><ErrorNote message={(error ?? startError)!} onRetry={error ? loadQueue : undefined} /></div>}

      <div className="grid grid-cols-12 gap-24">
        <div className="col-span-8">
          <CheckIn arrival={arrival} next={first ?? null} minutes={first ? Math.max(0, Math.round((now - first.since) / 60000)) : 0} onStartNext={startConsult} device={device} busy={busy} onStart={() => arrival && startConsult(arrival.patient_id)} onDismiss={() => setArrival(null)} onScanned={scanned} />
        </div>
        <div className="col-span-4">
          <FigureCards today={queue?.length ?? null} waiting={queue === null ? null : waiters.length}
            firstNote={first ? t("desk.minutes_first", { n: Math.max(0, Math.round((now - first.since) / 60000)) }) : undefined}
            device={device} deviceLabel={deviceLabel}
            labels={{ today: t("desk.appointments_today"), waiting: t("desk.waiting_now"), device: t("desk.device") }} />
        </div>
        <div className="col-span-8 flex flex-col gap-24">
          <Attention tiles={att.tiles} total={att.data?.total ?? 0} error={att.error} />
          {active && active.length > 0 && <InProgressList rows={active} onEnded={loadActive} />}
        </div>
        <div className="col-span-4 flex flex-col gap-24">
          <WaitingList compact waiters={waiters} ready={queue !== null} now={now} busy={busy} onStart={startConsult} />
          <TodayList queue={queue} now={now} />
        </div>
      </div>

      {dialog}
    </PageShell>
  );
}
