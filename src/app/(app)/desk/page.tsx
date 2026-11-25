"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { LiveFeed, type FeedStatus } from "@/lib/ws";
import type { Appt, DoctorPatient, LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, ErrorNote, Mascot } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Field } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { LinkButton } from "@/components/app/link-button";
import { Bar, DisplayFigure, Helper, Panel, PanelHeader, Row, RowName, SectionHead, Skeleton } from "@/components/app/primitives";
import { DayStrip } from "./_components/DayStrip";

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
const HIDE_KEY = "niramaya:desk-checklist-hidden";

/** One step of the checklist: a ticked disc when it is true, a dashed numbered disc when it is not. */
function StepMark({ done, index }: { done: boolean; index: number }) {
  return done ? (
    <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink bg-ink text-bg">
      <Icon name="check" size={15} />
    </span>
  ) : (
    <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-dashed border-dim-2 font-num text-caption text-dim-2">
      {index + 1}
    </span>
  );
}

/** The small outlined pill that sits on the hero's pink field, as on the finance overview. */
const HERO_PILL = "inline-flex items-center gap-8 rounded-pill border-hair border-current bg-transparent min-h-[40px] px-18 py-[9px] font-sans text-body-s font-semibold text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash max-sm:min-h-44";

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
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(HIDE_KEY) === "1"); }, []);
  const hide = () => { localStorage.setItem(HIDE_KEY, "1"); setHidden(true); };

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
    { done: online, title: t("desk.step.online"), body: t("desk.step.online_body"), action: null },
    { done: queue.length > 0, title: t("desk.step.appointments"), body: t("desk.step.appointments_body"), action: null },
    { done: arrival !== null, title: t("desk.step.arrived"), body: t("desk.step.arrived_body"),
      action: <Button asChild size="sm" variant="ghost" className="min-h-[44px]"><a href="#scan">{t("desk.scan.title_short")}</a></Button> },
    { done: activeConsults > 0, title: t("desk.step.consult"), body: t("desk.step.consult_body"),
      action: arrival ? <Button size="sm" className="min-h-[44px]" disabled={busy} onClick={() => startConsult(arrival.patient_id)}>{t("desk.start_consult")}</Button> : null },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const nextIndex = steps.findIndex((x) => !x.done);
  const today = new Date(now).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
  const loading = queue.length === 0 && patients.length === 0 && status === "connecting";

  return (
    <>
      <header className="mb-26">
        <div className="flex flex-wrap items-center justify-between gap-x-14 gap-y-10">
          <p className="m-0 font-sans text-body-s font-semibold text-ink">{today}</p>
          <span
            className={cn(
              "inline-flex min-h-[40px] items-center gap-10 rounded-pill border-panel border-ink bg-surface py-4 pl-6 pr-14 max-sm:min-h-44",
              "font-sans text-body-s font-semibold text-ink"
            )}
          >
            <span
              aria-hidden
              className={cn("grid h-[30px] min-w-[30px] place-items-center rounded-pill px-6", online ? "bg-ink text-bg" : "border-panel border-dashed border-ink bg-transparent text-ink")}
            >
              <Icon name={online ? "check" : "unknown"} size={14} />
            </span>
            <span>{t("desk.device")} · {online ? t("desk.status.open") : t(`desk.status.${status}`)}</span>
          </span>
        </div>

        <div className="mt-26 grid items-stretch gap-x-32 gap-y-26 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <section aria-labelledby="wait-h" className="min-w-0">
            {loading ? (
              <Skeleton className="h-[220px] w-full max-w-[560px] rounded-sm" />
            ) : arrival ? (
              <div key={arrival.patient_id}>
                <h1 id="wait-h" className="m-0 font-sans text-body font-semibold">{t("desk.next")}: {arrival.name}</h1>
                <p className="m-0 mt-2 font-sans text-caption text-dim-2">{[arrival.age ? t("desk.age", { age: arrival.age }) : null, arrival.reason, arrival.via].filter(Boolean).join(" · ")}</p>
                <DisplayFigure value={String(waiting)} swash="guiltfree" maxPx={132} className="mt-10" aria-label={t("desk.minutes_waiting")} />
                <p className="m-0 mt-14 font-sans text-body text-ink">{t("desk.minutes_waiting_line", { time: hhmm(arrival.since) })}</p>
                <p className="m-0 mt-4 font-sans text-body-s text-dim-2">{t("desk.waiting_count", { n: waitingList.length })}</p>
                <div className="mt-18 flex flex-wrap items-center gap-12">
                  <Button disabled={busy} onClick={() => startConsult(arrival.patient_id)}>{t("desk.start_consult")}</Button>
                  <Link href={`/patients/${arrival.patient_id}`} className={HERO_PILL}>{t("desk.open_chart")}<Icon name="chevronRight" size={14} /></Link>
                </div>
              </div>
            ) : (
              <div>
                <h1 id="wait-h" className="m-0 font-sans text-body font-semibold">{t("desk.next")}</h1>
                <DisplayFigure value="–" unknown swash="ink" maxPx={132} className="mt-10" />
                <p className="m-0 mt-14 font-disp text-h3 leading-[1.2] tracking-disp">{t("desk.empty_title")}</p>
                <p className="m-0 mt-4 max-w-[52ch] font-sans text-body-s text-dim-2">{t("desk.empty")}</p>
                <div className="mt-18"><Button asChild><a href="#scan">{t("desk.scan.title_short")}</a></Button></div>
              </div>
            )}
          </section>
          <DayStrip queue={queue} now={now} />
        </div>
      </header>

      {error && <div className="mb-22"><ErrorNote message={error} /></div>}

      {/* ── today, as a checklist: each step ticks itself when it is true ── */}
      {!hidden ? (
        <Panel id="today" aria-labelledby="today-h" className="reveal-in mb-22">
          <PanelHeader title={t("desk.today")} className="mb-8" />
          <h2 id="today-h" className="m-0 font-disp text-h3 leading-[1.25] tracking-disp text-ink">{t("desk.today_sub")}</h2>
          <Helper className="mt-4 max-w-[56ch]">{t("desk.today_body")}</Helper>
          <p className="m-0 mt-14 text-caption font-semibold">{t("desk.done_of", { n: doneCount, total: steps.length })}</p>
          <Bar className="mt-6" percent={(doneCount / steps.length) * 100} fill="bg-ink" label={t("desk.done_of", { n: doneCount, total: steps.length })} />
          <ol className="m-0 mt-8 list-none p-0">
            {steps.map((x, i) => (
              <li key={x.title} className="grid grid-cols-[30px_1fr] gap-x-14 gap-y-10 border-b border-rule py-14 last:border-b-0 sm:grid-cols-[30px_1fr_auto] sm:items-center">
                <StepMark done={x.done} index={i} />
                <div className="min-w-0">
                  <p className={cn("m-0 text-body-s", x.done ? "text-dim-2" : "font-semibold")}>{x.done ? <span className="sr-only">{t("desk.done")}: </span> : null}{x.title}</p>
                  {x.done ? null : <Helper className="mt-2">{x.body}</Helper>}
                </div>
                {x.done || !x.action ? null : <div className={cn("col-start-2 flex flex-wrap items-center gap-x-14 gap-y-4 sm:col-start-3 sm:justify-end", i !== nextIndex && "opacity-90")}>{x.action}</div>}
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-14 gap-y-4 border-t border-rule pt-12">
            <span className="text-caption text-dim-2">{t("desk.hide_note")}</span>
            <LinkButton onClick={hide} tall>{t("desk.hide")}</LinkButton>
          </div>
        </Panel>
      ) : null}

      {hidden ? <LinkButton onClick={() => { localStorage.removeItem(HIDE_KEY); setHidden(false); }} className="mb-22">{t("desk.show")}</LinkButton> : null}

      {/* ── the last thing the desk heard ── */}
      {last && (
        <Panel className="mb-22 flex-row flex-wrap items-center justify-between gap-14">
          <div className="min-w-0">
            <p className="m-0 font-sans text-caption text-dim-2">{t("desk.feed.title")}</p>
            <p className="m-0 text-body-s">{t(`desk.event.${last.type}`, { name: (last.data as { name?: string }).name ?? "?", number: (last.data as { number?: string }).number ?? "" })}, {new Date(last.ts).toLocaleTimeString()}</p>
          </div>
          {(last.data as { patient_id?: string }).patient_id && (
            <Link href={`/patients/${(last.data as { patient_id: string }).patient_id}`} className={cn(HERO_PILL, "border-ink")}>{t("desk.open_chart")}</Link>
          )}
        </Panel>
      )}

      <SectionHead title={t("desk.queue")} caption={t("desk.queue_caption")} />
      <div className="grid items-start gap-22 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-22">
          <Panel>
            <PanelHeader title={t("desk.waiting")} meta={waitingList.length} />
            {waitingList.length === 0 ? <Helper>{t("desk.waiting_empty")}</Helper> : (
              <div>{waitingList.map((a) => (
                <Row key={a.id}>
                  <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(a.patient_name ?? "?").slice(0, 1)}</span>
                  <RowName name={a.patient_name ?? "?"} href={`/patients/${a.patient_id}`} sub={a.reason ?? undefined} />
                  <Badge tone="confirmed">{t("desk.appt.status.checked_in")}</Badge>
                </Row>))}</div>)}
          </Panel>
          <Panel>
            <PanelHeader title={t("desk.queue")} meta={queue.length} />
            {queue.length === 0 ? <Helper>{t("desk.queue_empty")}</Helper> : (
              <div>{queue.map((a) => (
                <Row key={a.id}>
                  <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-rule font-num text-micro">{hhmm(a.starts_at)}</span>
                  <RowName name={a.patient_name ?? "?"} href={`/patients/${a.patient_id}`} sub={a.reason ?? undefined} />
                  <Badge tone={a.status === "checked_in" ? "confirmed" : a.status === "booked" ? "neutral" : "draft"}>{t(`desk.appt.status.${a.status}`)}</Badge>
                </Row>))}</div>)}
          </Panel>
        </div>

        <aside className="flex min-w-0 flex-col gap-22">
          <Panel id="scan">
            <PanelHeader title={t("desk.scan.title")} />
            <form onSubmit={(e) => { e.preventDefault(); open(qr); }} className="flex flex-col gap-14">
              <Field id="qr-code" label={t("desk.scan.label")}>
                <Input id="qr-code" placeholder={t("desk.scan.placeholder")} value={qr} onChange={(e) => setQr(e.target.value)} className="py-10 text-body-s" />
              </Field>
              <div className="flex flex-wrap items-start gap-12">
                <Button type="submit" disabled={busy || qr.trim().length < 10}>{t("desk.scan.submit")}</Button>
                <CameraScan onCode={onCamera} />
              </div>
            </form>
          </Panel>
          <Panel>
            <PanelHeader title={t("desk.my_patients")} meta={patients.length} />
            {patients.length === 0 ? <Helper>{t("common.none")}</Helper> : (
              <div>{patients.map((p) => (
                <Row key={p.id}>
                  <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(p.name ?? "?").slice(0, 1)}</span>
                  <RowName name={p.name ?? p.id.slice(0, 8)} href={`/patients/${p.id}`} sub={t("chart.access_until", { time: hhmm(p.access_expires_at) })} />
                  <span />
                </Row>))}</div>)}
          </Panel>
          <div aria-hidden className="hidden justify-center xl:flex"><Mascot state={arrival ? "listening" : "sleeping"} size={96} /></div>
        </aside>
      </div>
    </>
  );
}
