"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { LiveFeed, type FeedStatus } from "@/lib/ws";
import type { Appt, DoctorPatient, LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, ErrorNote, Field } from "@/components/ui";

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
    return () => feed.stop();
  }, [loadPatients, loadQueue]);

  async function open(code: string) {
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ patient_id: string }>("/api/desk/scan", { body: { qr_string: code.trim() } });
      router.push(`/patients/${data.patient_id}`);
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const onCamera = useCallback((c: string) => { setQr(c); open(c); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tone = status === "open" ? "confirmed" : status === "closed" ? "danger" : "draft";
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">{t("desk.title")}</h1>
        <Badge tone={tone}>{t(`desk.status.${status}`)}</Badge>
      </div>
      {error && <ErrorNote message={error} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("desk.feed.title")}>
          {events.length === 0 ? <p className="text-sm text-muted">{t("desk.feed.empty")}</p> : (
            <ul className="space-y-3" aria-live="polite">
              {events.map((e) => {
                const d = e.data as { patient_id?: string; name?: string; via?: string; device?: string };
                return (
                  <li key={e.seq} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                    <div>
                      <p className="font-medium">{t(`desk.event.${e.type}`, { name: d.name ?? "?" })}</p>
                      <p className="text-xs text-muted">
                        {new Date(e.ts).toLocaleTimeString()} · {d.via === "browser" ? t("desk.event.via_browser") : t("desk.event.via_device", { device: d.device ?? "" })}
                      </p>
                    </div>
                    {d.patient_id && <Link className="text-sm font-medium text-neem-700 underline" href={`/patients/${d.patient_id}`}>{t("desk.open_chart")}</Link>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <div className="space-y-6">
          <Card title={t("desk.scan.title")}>
            <form onSubmit={(e) => { e.preventDefault(); open(qr); }} className="space-y-3">
              <Field label={t("desk.scan.label")} placeholder={t("desk.scan.placeholder")} value={qr} onChange={(e) => setQr(e.target.value)} />
              <div className="flex flex-wrap items-start gap-3">
                <Button type="submit" disabled={busy || qr.trim().length < 10}>{t("desk.scan.submit")}</Button>
                <CameraScan onCode={onCamera} />
              </div>
            </form>
          </Card>
          <Card title={t("desk.queue")}>
            {queue.length === 0 ? <p className="text-sm text-muted">{t("desk.queue_empty")}</p> : (
              <ul className="divide-y divide-line text-sm">
                {queue.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2">
                    <span><span className="font-medium">{new Date(a.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> {a.patient_name ?? "?"}{a.age ? `, ${a.age}` : ""}{a.reason ? <span className="text-muted"> · {a.reason}</span> : null}</span>
                    <Badge tone={a.status === "checked_in" ? "confirmed" : a.status === "booked" ? "neutral" : "draft"}>{t(`desk.appt.status.${a.status}`)}</Badge>
                  </li>))}
              </ul>)}
          </Card>
          <Card title={t("desk.my_patients")}>
            {patients.length === 0 ? <p className="text-sm text-muted">{t("common.none")}</p> : (
              <ul className="divide-y divide-line">
                {patients.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                    <Link className="font-medium text-neem-700 underline" href={`/patients/${p.id}`}>{p.name ?? p.id.slice(0, 8)}</Link>
                    <span className="text-muted">{t("desk.access_until", { time: new Date(p.access_expires_at).toLocaleTimeString() })}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function DeskPage() {
  return <Shell roles={["doctor"]}><Desk /></Shell>;
}
