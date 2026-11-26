"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LiveFeed } from "@/lib/ws";
import type { Appt, LiveEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { ErrorNote } from "@/components/ui";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { type Arrival } from "./_components/Arrival";
import { AskBar } from "./_components/AskBar";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    const feed = new LiveFeed((e) => {
      if (e.type !== "qr_scan") return;
      const d = e.data as unknown as Arrival;
      if (!d.patient_id) return;
      setLive((prev) => [e, ...prev].slice(0, 50));
      setArrival((cur) => (cur?.patient_id === d.patient_id ? { ...cur, ...d } : d));
      loadQueue();
    }, () => undefined);
    feed.start();
    const tick = setInterval(() => { setNow(Date.now()); loadDevice(); loadActive(); }, 30000);
    return () => { feed.stop(); clearInterval(tick); };
  }, [loadQueue, loadActive, loadDevice]);

  async function startConsult(patientId: string) {
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ id: string }>("/api/consults", { body: { patient_id: patientId } });
      router.push(`/consults/${data.id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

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
  const mood = busy ? "working" : waiters.length > 0 ? "listening" : device === "connected" ? "idle" : "sleeping";

  return (
    <div className="mx-auto w-full max-w-[1360px] pb-[150px]">
      <header className="mb-32 flex items-end justify-between gap-22">
        <div className="flex min-w-0 items-center gap-18">
          <Nirmaya state={mood} size={72} className="flex-none" />
          <div className="min-w-0">
            <h1 className="m-0 break-words font-serif text-h1 text-ink">{greet}{user?.name ? `, ${user.name}` : ""}</h1>
            <p className="m-0 mt-4 font-sans text-body-s text-dim-2">{today}</p>
          </div>
        </div>
        <p data-device-status className="m-0 inline-flex flex-none items-center gap-8 rounded-pill border-hair border-rule bg-surface px-14 py-6 font-sans text-caption font-medium text-ink">
          <span aria-hidden className={cn("block h-[9px] w-[9px] rounded-pill", device === "connected" ? "bg-mint ring-[3px] ring-[color-mix(in_srgb,var(--mint)_35%,transparent)]" : "border-hair border-dashed border-dim")} />
          {t("desk.device")}: {device === null ? "-" : deviceLabel}
        </p>
      </header>

      {error && <div className="mb-22"><ErrorNote message={error} onRetry={loadQueue} /></div>}

      <div className="grid gap-22 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CheckIn arrival={arrival} next={first ?? null} minutes={first ? Math.max(0, Math.round((now - first.since) / 60000)) : 0} onStartNext={startConsult} device={device} busy={busy} onStart={() => arrival && startConsult(arrival.patient_id)} onDismiss={() => setArrival(null)} onScanned={scanned} />
        </div>
        <div className="lg:col-span-4">
          <FigureCards today={queue?.length ?? null} waiting={queue === null ? null : waiters.length}
            firstNote={first ? t("desk.minutes_first", { n: Math.max(0, Math.round((now - first.since) / 60000)) }) : undefined}
            device={device} deviceLabel={deviceLabel}
            labels={{ today: t("desk.appointments_today"), waiting: t("desk.waiting_now"), device: t("desk.device") }} />
        </div>
      </div>

      <div className="mt-22 grid items-start gap-22 lg:grid-cols-12">
        <div className="flex flex-col gap-22 lg:col-span-8">
          <WaitingList waiters={waiters} ready={queue !== null} now={now} busy={busy} onStart={startConsult} />
          <InProgressList rows={active} />
        </div>
        <div className="lg:col-span-4">
          <TodayList queue={queue} />
        </div>
      </div>

      <AskBar />
    </div>
  );
}
