"use client";
import { useEffect, useRef, useState } from "react";
import type { Segment } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { Helper } from "@/components/app/primitives";
import { useRecorder } from "./useRecorder";

const HINTS = ["auto", "en-IN", "hi-IN", "ml-IN", "ta-IN", "te-IN", "kn-IN", "bn-IN", "mr-IN"] as const;
const HINT_KEY: Record<string, string> = { auto: "auto", "en-IN": "en", "hi-IN": "hi", "ml-IN": "ml", "ta-IN": "ta", "te-IN": "te", "kn-IN": "kn", "bn-IN": "bn", "mr-IN": "mr" };

/** Heard lines. Every one is a Draft: speech turned to text by a machine, until the doctor confirms the notes. */
export function Transcript({ consultId, segments, active, onAdd }: { consultId: string; segments: Segment[]; active: boolean; onAdd: (text: string, speaker: string) => Promise<void> }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("doctor");
  const [hint, setHint] = useState<string>("auto");
  const [busy, setBusy] = useState(false);
  const rec = useRecorder(consultId, segments.reduce((m, s) => Math.max(m, s.seq + 1), 0), hint);
  const seen = useRef<Set<number> | null>(null);
  const fresh = useRef<Set<number>>(new Set());
  // Lines that arrive after the first paint get a short entrance; the ones already there do not move.
  if (seen.current === null) seen.current = new Set(segments.map((s) => s.seq));
  for (const s of segments) if (!seen.current.has(s.seq)) { seen.current.add(s.seq); fresh.current.add(s.seq); }
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [segments.length]);
  useEffect(() => { if (!active) rec.stop(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const listening = rec.status === "listening";
  const msg = rec.status === "denied" ? t("mic.denied") : rec.status === "norecord" ? t("mic.no_record") : rec.status === "unsupported" ? t("mic.unsupported") : rec.failed ? t("mic.upload_failed", { message: rec.failed }) : null;
  return (
    <Card title={t("consult.transcript")} meta={<StateBadge state="draft" />}>
      {active && (
        <div className="mb-14 rounded-notice border-hair border-rule p-12">
          <div className="flex flex-wrap items-center gap-10">
            <Button type="button" variant={listening ? "danger" : "primary"} onClick={() => (listening ? rec.stop() : rec.start())} disabled={rec.status === "starting"}>
              <Icon name="mic" size={15} />{listening ? t("mic.stop") : t("mic.start")}
            </Button>
            <Select aria-label={t("mic.language")} value={hint} onChange={(e) => setHint(e.target.value)} disabled={listening} className="min-w-[10rem] py-8 pl-12 pr-30 text-caption">
              {HINTS.map((h) => <option key={h} value={h}>{h === "auto" ? t("mic.lang.auto") : t(`lang.${HINT_KEY[h]}`)}</option>)}
            </Select>
            {listening && <span role="status" className="inline-flex items-center gap-8 font-sans text-caption font-semibold text-ink"><span aria-hidden className="block h-10 w-10 animate-pulse rounded-pill bg-ink motion-reduce:animate-none" />{t("mic.listening")}</span>}
          </div>
          <div className="mt-10 h-6 overflow-hidden rounded-pill bg-ink-wash" aria-hidden>
            <span ref={rec.meter} className="block h-full origin-left rounded-pill bg-ink" style={{ transform: "scaleX(0)", transition: "transform 80ms linear" }} />
          </div>
          {msg && <p role="alert" className="m-0 mt-10 text-caption font-semibold text-alert">{msg}</p>}
        </div>)}
      <div ref={list} className="mb-14 max-h-[22rem] overflow-y-auto" aria-live="polite">
        {segments.length === 0 && <Helper>{t("consult.transcript_empty")}</Helper>}
        <ul className="m-0 list-none p-0">
          {segments.map((s) => (
            <li key={s.seq} className={cn("grid grid-cols-[auto_1fr] gap-12 border-b border-rule py-10 last:border-b-0", fresh.current.has(s.seq) && "reveal-in")}>
              <span className="pt-2 font-num text-micro uppercase tracking-micro text-dim-2">{t(`consult.speaker.${s.speaker}`)}</span>
              <span className="min-w-0">
                <span className="break-words text-body-s leading-[1.45]">{s.text}</span>
                <span className="mt-4 flex flex-wrap items-center gap-6">
                  {s.source === "audio" && <><Badge tone="draft">{t("chart.state.draft")}</Badge><Badge><Icon name="mic" size={10} />{t("consult.mic")}</Badge></>}
                  {s.text.startsWith("[simulated") && <Badge tone="unknown"><Icon name="unknown" size={10} />{t("mic.simulated")}</Badge>}
                  {s.lang && <Badge tone="neutral">{s.lang}</Badge>}
                </span>
              </span>
            </li>))}
        </ul>
      </div>
      {active && (
        <form className="flex flex-wrap gap-8" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onAdd(text, speaker); setText(""); } finally { setBusy(false); } }}>
          <div className="w-full"><Select className="py-10 pl-14 pr-32 text-body-s" value={speaker} onChange={(e) => setSpeaker(e.target.value)} aria-label={t("consult.speaker")}>
            <option value="doctor">{t("consult.speaker.doctor")}</option><option value="patient">{t("consult.speaker.patient")}</option></Select></div>
          <Input className="min-w-0 flex-1 basis-[10rem] py-10 text-body-s" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("consult.type_line")} aria-label={t("consult.type_line")} />
          <Button type="submit" disabled={busy || !text.trim()}>{t("consult.add_line")}</Button>
        </form>)}
    </Card>
  );
}
