"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { LiveFeed, type FeedStatus } from "@/lib/ws";
import type { Appt, DoctorPatient, LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, ErrorNote, Mascot } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Field } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Bar, FitFigure, Helper, Panel, SectionLabel } from "@/components/app/primitives";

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
        <Icon name="qr" size={15} />{on ? t("desk.scan.camera_stop") : t("desk.scan.camera")}
      </Button>
      {on && <video ref={video} className="mt-14 w-full max-w-sm rounded-panel border-panel border-ink" muted playsInline />}
      {unsupported && <Helper className="mt-10">{t("desk.scan.camera_unsupported")}</Helper>}
    </div>
  );
}

type Arrival = { patient_id: string; name: string; since: number; via: string; age?: number | null; reason?: string | null };

const hhmm = (iso: string | number) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A step in the "today" checklist: a ticked disc when done, a dashed numbered disc when not. */
function Step({ n, done, title, body, action }: { n: number; done: boolean; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-14 border-b border-rule py-14 last:border-b-0">
      <span aria-hidden className={cn("grid h-[30px] w-[30px] flex-none place-items-center rounded-pill font-num text-caption", done ? "bg-ink text-bg" : "border-panel border-dashed border-dim text-dim-2")}>
        {done ? <Icon name="check" size={14} /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("m-0 text-body-s", done ? "text-dim-2" : "font-semibold")}>{title}</p>
        {!done && body ? <p className="m-0 mt-2 font-sans text-caption text-dim-2">{body}</p> : null}
      </div>
      {!done && action}
    </li>
  );
}

export default function Desk() {
  const { t, err, lang } = useT();
  const router = useRouter();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<FeedStatus>("connecting");
  const [patients, setPatients] = useState<DoctorPatient[]>([]);
  const [queue, setQueue] = useState<Appt[]>([]);
  const [activeConsults, setActiveConsults] = useState(0);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const scanRef = useRef<HTMLDetailsElement>(null);

  const loadPatients = useCallback(async () => {
    try { setPatients((await api<DoctorPatient[]>("/api/doctor/patients")).data); } catch (x) { setError(err(x)); }
  }, [err]);
  const loadQueue = useCallback(async () => {
    try { setQueue((await api<Appt[]>("/api/appointments")).data); } catch (x) { setError(err(x)); }
  }, [err]);
  const loadConsults = useCallback(async () => {
    try { setActiveConsults((await api<unknown[]>("/api/consults?status=active")).data.length); } catch { setActiveConsults(0); }
  }, []);

  useEffect(() => {
    loadPatients(); loadQueue(); loadConsults();
    const feed = new LiveFeed((e) => {
      if (e.type === "hello") return;
      setEvents((prev) => [e, ...prev].slice(0, 50));
      if (e.type === "qr_scan") { loadPatients(); loadQueue(); }
      if (e.type === "consult_started") loadConsults();
    }, setStatus);
    feed.start();
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => { feed.stop(); clearInterval(tick); };
  }, [loadPatients, loadQueue, loadConsults]);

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
  const last = events[0];

  const steps = [
    { done: online, title: t("desk.step.online"), body: t("desk.step.online_body") },
    { done: queue.length > 0, title: t("desk.step.appointments"), body: t("desk.step.appointments_body") },
    { done: arrival !== null, title: t("desk.step.arrived"), body: t("desk.step.arrived_body"),
      action: <Button variant="ghost" onClick={() => { if (scanRef.current) { scanRef.current.open = true; scanRef.current.scrollIntoView({ behavior: "smooth", block: "center" }); } }}>{t("desk.scan.title_short")}</Button> },
    { done: activeConsults > 0, title: t("desk.step.consult"), body: t("desk.step.consult_body"),
      action: arrival ? <Button disabled={busy} onClick={() => startConsult(arrival.patient_id)}>{t("desk.start_consult")}</Button> : undefined },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const today = new Date(now).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-22">
      {error && <ErrorNote message={error} />}

      {/* ── the hero: whoever is next, and how long they have waited ── */}
      <section aria-label={t("desk.next")} className="relative overflow-hidden rounded-card bg-bucket-guiltfree p-22 text-ink sm:p-32">
        <div className="flex flex-wrap items-center justify-between gap-14">
          <SectionLabel className="text-ink">{today}</SectionLabel>
          <span className="inline-flex items-center gap-8 rounded-pill border-panel border-dashed border-ink px-14 py-6 font-num text-micro uppercase tracking-micro">
            <span aria-hidden className={cn("h-8 w-8 rounded-pill", online ? "bg-ink" : "border-panel border-ink")} />
            {t("desk.device")} · {online ? t("desk.status.open") : t(`desk.status.${status}`)}
          </span>
        </div>

        {arrival ? (
          <div key={arrival.patient_id} className="reveal-in mt-22">
            <h1 className="m-0 font-disp leading-[1.02] tracking-disp" style={{ fontSize: "clamp(36px, 6vw, 72px)" }}>{arrival.name}</h1>
            <p className="m-0 mt-10 max-w-[46ch] font-sans text-body">{[arrival.age ? t("desk.age", { age: arrival.age }) : null, arrival.reason, arrival.via].filter(Boolean).join(" · ")}</p>
            <p className="m-0 mt-26 text-body-s font-semibold">{t("desk.minutes_waiting")}</p>
            <FitFigure sizeText={String(waiting)} maxPx={140} minPx={64} wrapperClassName="mt-6 max-w-[520px]" className="tracking-[-0.02em]">{waiting}</FitFigure>
            <div className="mt-22 flex flex-wrap items-center gap-12">
              <Button disabled={busy} onClick={() => startConsult(arrival.patient_id)}>{t("desk.start_consult")}</Button>
              <Link href={`/patients/${arrival.patient_id}`} className="inline-flex items-center justify-center rounded-pill border-panel border-ink bg-transparent px-22 py-10 font-sans text-caption font-semibold text-ink no-underline shadow-stamp transition-[transform,box-shadow] duration-press ease-out active:translate-y-2 active:shadow-stamp-pressed motion-reduce:transition-none">{t("desk.open_chart")}</Link>
              <span className="rounded-pill bg-ink px-14 py-6 font-sans text-caption font-semibold text-bg">{t("desk.waiting_count", { n: waitingList.length })}</span>
            </div>
          </div>
        ) : (
          <div className="mt-22">
            <h1 className="m-0 font-disp leading-[1.02] tracking-disp" style={{ fontSize: "clamp(36px, 6vw, 72px)" }}>{t("desk.empty_title")}</h1>
            <p className="m-0 mt-10 max-w-[46ch] font-sans text-body">{t("desk.empty")}</p>
            <p aria-hidden className="figure m-0 mt-26 leading-none tracking-[-0.02em]" style={{ fontSize: "clamp(64px, 12vw, 140px)" }}>--</p>
            <div className="mt-22">
              <Button onClick={() => { if (scanRef.current) { scanRef.current.open = true; scanRef.current.scrollIntoView({ behavior: "smooth", block: "center" }); } }}>{t("desk.scan.title_short")}</Button>
            </div>
          </div>
        )}
        <div aria-hidden className="pointer-events-none absolute bottom-22 right-22 hidden sm:block"><Mascot state={arrival ? "listening" : "sleeping"} size={132} /></div>
      </section>

      {/* ── today, as a checklist: each step is ticked by what is really happening ── */}
      <section aria-labelledby="today-h">
        <Panel className="rounded-card p-22 sm:p-26">
          <h2 id="today-h" className="m-0 font-disp text-h3 leading-[1.1] tracking-disp">{t("desk.today")}</h2>
          <p className="m-0 mt-4 font-disp text-h2 leading-[1.1] tracking-disp">{t("desk.today_sub")}</p>
          <Helper className="mt-10 max-w-[56ch]">{t("desk.today_body")}</Helper>
          <p className="m-0 mb-8 mt-18 text-caption font-semibold">{t("desk.done_of", { n: doneCount, total: steps.length })}</p>
          <Bar percent={(doneCount / steps.length) * 100} fill="bg-ink" label={t("desk.done_of", { n: doneCount, total: steps.length })} />
          <ul className="m-0 mt-14 list-none p-0">
            {steps.map((s, i) => <Step key={s.title} n={i + 1} {...s} />)}
          </ul>
        </Panel>
      </section>

      {/* ── the last thing the desk heard ── */}
      {last && (
        <Panel className="flex-row flex-wrap items-center justify-between gap-14">
          <div className="flex items-center gap-14">
            <span aria-hidden className="font-num text-body text-dim">--</span>
            <div>
              <p className="m-0 font-sans text-caption text-dim-2">{t("desk.feed.title")}</p>
              <p className="m-0 text-body-s">{t(`desk.event.${last.type}`, { name: (last.data as { name?: string }).name ?? "?", number: (last.data as { number?: string }).number ?? "" })}, {new Date(last.ts).toLocaleTimeString()}</p>
            </div>
          </div>
          {(last.data as { patient_id?: string }).patient_id && (
            <Link href={`/patients/${(last.data as { patient_id: string }).patient_id}`} className="rounded-pill border-panel border-ink px-22 py-10 font-sans text-caption font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">{t("desk.open_chart")}</Link>
          )}
        </Panel>
      )}

      <div className="grid gap-22 lg:grid-cols-[1fr_minmax(0,360px)]">
        <div className="flex min-w-0 flex-col gap-22">
          <div className="grid gap-22 md:grid-cols-2">
            <Card title={t("desk.waiting")} meta={waitingList.length}>
              {waitingList.length === 0 ? <Helper>{t("desk.waiting_empty")}</Helper> : (
                <ul className="m-0 list-none p-0">
                  {waitingList.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 text-body-s last:border-b-0">
                      <Link className="font-semibold text-ink underline-offset-[3px] hover:underline" href={`/patients/${a.patient_id}`}>{a.patient_name ?? "?"}</Link>
                      <Badge tone="confirmed">{t("desk.appt.status.checked_in")}</Badge>
                    </li>))}
                </ul>)}
            </Card>
            <Card title={t("desk.queue")} meta={queue.length}>
              {queue.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
                <ul className="m-0 list-none p-0">
                  {queue.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 text-body-s last:border-b-0">
                      <span className="min-w-0"><span className="font-num text-caption">{hhmm(a.starts_at)}</span> {a.patient_name ?? "?"}{a.reason ? <span className="text-dim-2"> · {a.reason}</span> : null}</span>
                      <Badge tone={a.status === "checked_in" ? "confirmed" : a.status === "booked" ? "neutral" : "draft"}>{t(`desk.appt.status.${a.status}`)}</Badge>
                    </li>))}
                </ul>)}
            </Card>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-22">
          <Card title={t("desk.my_patients")} meta={patients.length}>
            {patients.length === 0 ? <Helper>{t("common.none")}</Helper> : (
              <ul className="m-0 list-none p-0">
                {patients.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-12 border-b border-rule py-10 text-body-s last:border-b-0">
                    <Link className="font-semibold text-ink underline-offset-[3px] hover:underline" href={`/patients/${p.id}`}>{p.name ?? p.id.slice(0, 8)}</Link>
                    <span className="font-num text-caption text-dim-2">{hhmm(p.access_expires_at)}</span>
                  </li>))}
              </ul>)}
          </Card>
          <details id="scan" ref={scanRef} className="rounded-panel border-panel border-ink p-22">
            <summary className="flex cursor-pointer items-center justify-between gap-12 rounded-xs font-disp text-h3 leading-[1.1] tracking-disp">{t("desk.scan.title")}<Icon name="chevronDown" size={16} /></summary>
            <form onSubmit={(e) => { e.preventDefault(); open(qr); }} className="mt-18 flex flex-col gap-14">
              <Field id="qr-code" label={t("desk.scan.label")}>
                <Input id="qr-code" placeholder={t("desk.scan.placeholder")} value={qr} onChange={(e) => setQr(e.target.value)} className="py-10 text-body-s" />
              </Field>
              <div className="flex flex-wrap items-start gap-12">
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
