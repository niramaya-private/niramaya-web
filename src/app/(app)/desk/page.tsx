"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { LiveFeed, type FeedStatus } from "@/lib/ws";
import type { Appt, DoctorPatient, LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, EmptyState, ErrorNote, Field, PageHeader } from "@/components/ui";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

function CameraScan({ onCode }: { onCode: (c: string) => void }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    if (!on) return;
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) { setUnsupported(true); setOn(false); return; }
    const det = new Ctor({ formats: ["qr_code"] });
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
        while (!stop && video.current) {
          const found = await det.detect(video.current).catch(() => []);
          if (found[0]?.rawValue) { onCode(found[0].rawValue); setOn(false); return; }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch { setUnsupported(true); setOn(false); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [on, onCode]);

  return (
    <div>
      <Button type="button" variant="ghost" onClick={() => { setUnsupported(false); setOn((v) => !v); }}>
        {on ? t("desk.scan.camera_stop") : t("desk.scan.camera")}
      </Button>
      {on && <video ref={video} className="mt-3 w-full max-w-sm rounded-lg" muted playsInline />}
      {unsupported && <p className="mt-2 text-sm text-muted">{t("desk.scan.camera_unsupported")}</p>}
    </div>
  );
}

type Arrival = { patient_id: string; name: string; since: number; via: string; age?: number | null; reason?: string | null };

function Desk() {
  const { t, err } = useT();
  const router = useRouter();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<FeedStatus>("connecting");
  const [patients, setPatients] = useState<DoctorPatient[]>([]);
  const [queue, setQueue] = useState<Appt[]>([]);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const loadPatients = useCallback(async () => {
    try { setPatients((await api<DoctorPatient[]>("/api/doctor/patients")).data); } catch (x) { setError(err(x)); }
  }, [err]);
  const loadQueue = useCallback(async () => {
    try { setQueue((await api<Appt[]>("/api/appointments")).data); } catch (x) { setError(err(x)); }
  }, [err]);

  useEffect(() => {
    loadPatients(); loadQueue();
    const feed = new LiveFeed((e) => {
      if (e.type === "hello") return;
      setEvents((prev) => [e, ...prev].slice(0, 50));
      if (e.type === "qr_scan") { loadPatients(); loadQueue(); }
    }, setStatus);
    feed.start();
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => { feed.stop(); clearInterval(tick); };
  }, [loadPatients, loadQueue]);

  async function open(code: string) {
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ patient_id: string }>("/api/desk/scan", { body: { qr_string: code.trim() } });
      router.push(`/patients/${data.patient_id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const onCamera = useCallback((c: string) => { setQr(c); open(c); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function startConsult(patientId: string) {
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ id: string }>("/api/consults", { body: { patient_id: patientId } });
      router.push(`/consults/${data.id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  // The hero is whoever arrived last. With no live scan it falls back to the first person already checked in.
  const scan = events.find((e) => e.type === "qr_scan" && (e.data as { patient_id?: string }).patient_id);
  const checked = queue.find((a) => a.status === "checked_in");
  const arrival: Arrival | null = scan
    ? { patient_id: (scan.data as { patient_id: string }).patient_id, name: (scan.data as { name?: string }).name ?? "?", since: new Date(scan.ts).getTime(), via: (scan.data as { via?: string }).via === "browser" ? t("desk.event.via_browser") : t("desk.event.via_device", { device: (scan.data as { device?: string }).device ?? "" }) }
    : checked ? { patient_id: checked.patient_id, name: checked.patient_name ?? "?", since: new Date(checked.starts_at).getTime(), via: t("desk.appt.status.checked_in"), age: checked.age, reason: checked.reason } : null;
  const waiting = arrival ? Math.max(0, Math.round((now - arrival.since) / 60000)) : 0;
  const waitingList = queue.filter((a) => a.status === "checked_in" && a.patient_id !== arrival?.patient_id);
  const online = status === "open";

  return (
    <div className="space-y-6">
      <PageHeader title={t("desk.title")} purpose={t("desk.purpose")} />
      {error && <ErrorNote message={error} />}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {arrival ? (
            <section key={arrival.patient_id} className="anim-slide rounded-xl border border-neem-300 bg-surface p-6" aria-label={t("desk.next")}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("desk.next")}</p>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-4xl font-semibold">{arrival.name}</h2>
                  <p className="mt-1 text-sm text-muted">{[arrival.age ? t("desk.age", { age: arrival.age }) : null, arrival.reason, arrival.via].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-5xl font-semibold leading-none text-saffron">{waiting}</p>
                  <p className="mt-1 text-xs text-muted">{t("desk.minutes_waiting")}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button disabled={busy} onClick={() => startConsult(arrival.patient_id)}>{t("desk.start_consult")}</Button>
                <Link href={`/patients/${arrival.patient_id}`} className="press inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-neem-50">{t("desk.open_chart")}</Link>
              </div>
            </section>
          ) : (
            <EmptyState message={t("desk.empty")} action={<a href="#scan" className="text-sm font-medium text-neem-700 underline">{t("desk.scan.title")}</a>} />
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <Card title={t("desk.waiting")}>
              {waitingList.length === 0 ? <p className="text-sm text-muted">{t("desk.waiting_empty")}</p> : (
                <ul className="divide-y divide-line text-sm">
                  {waitingList.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 py-2">
                      <Link className="font-medium hover:underline" href={`/patients/${a.patient_id}`}>{a.patient_name ?? "?"}</Link>
                      <Badge tone="confirmed">{t("desk.appt.status.checked_in")}</Badge>
                    </li>))}
                </ul>)}
            </Card>
            <Card title={t("desk.queue")}>
              {queue.length === 0 ? <p className="text-sm text-muted">{t("desk.queue_empty")}</p> : (
                <ul className="divide-y divide-line text-sm">
                  {queue.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 py-2">
                      <span><span className="font-data">{new Date(a.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> {a.patient_name ?? "?"}{a.reason ? <span className="text-muted"> · {a.reason}</span> : null}</span>
                      <Badge tone={a.status === "checked_in" ? "confirmed" : a.status === "booked" ? "neutral" : "draft"}>{t(`desk.appt.status.${a.status}`)}</Badge>
                    </li>))}
                </ul>)}
            </Card>
          </div>
        </div>

        <aside className="space-y-6">
          <Card title={t("desk.device")}>
            <p className="flex items-center gap-2 text-sm"><span aria-hidden className={`inline-block h-2 w-2 rounded-full ${online ? "bg-fine anim-pulse" : "bg-muted"}`} />{online ? t("nav.device_online") : t(`desk.status.${status}`)}</p>
            {events[0] && <p className="mt-1 text-xs text-muted">{t(`desk.event.${events[0].type}`, { name: (events[0].data as { name?: string }).name ?? "?" })}, {new Date(events[0].ts).toLocaleTimeString()}</p>}
          </Card>
          <Card title={t("desk.my_patients")}>
            {patients.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
              <ul className="divide-y divide-line">
                {patients.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <Link className="font-medium text-neem-700 hover:underline" href={`/patients/${p.id}`}>{p.name ?? p.id.slice(0, 8)}</Link>
                    <span className="font-data text-xs text-muted">{new Date(p.access_expires_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  </li>))}
              </ul>)}
          </Card>
          <details id="scan" className="rounded-xl border border-line bg-surface p-5">
            <summary className="cursor-pointer font-display text-lg font-semibold">{t("desk.scan.title")}</summary>
            <form onSubmit={(e) => { e.preventDefault(); open(qr); }} className="mt-3 space-y-3">
              <Field label={t("desk.scan.label")} placeholder={t("desk.scan.placeholder")} value={qr} onChange={(e) => setQr(e.target.value)} />
              <div className="flex flex-wrap items-start gap-3">
                <Button type="submit" disabled={busy || qr.trim().length < 10}>{t("desk.scan.submit")}</Button>
                <CameraScan onCode={onCamera} />
              </div>
            </form>
          </details>
        </aside>
      </div>
    </div>
  );
}

export default function DeskPage() {
  return <Shell roles={["doctor"]}><Desk /></Shell>;
}
