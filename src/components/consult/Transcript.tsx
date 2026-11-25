"use client";
import { useState } from "react";
import type { Segment } from "@/lib/types";
import { useT } from "@/i18n";
import { Button, Card } from "@/components/ui";

export function Transcript({ segments, active, onAdd }: { segments: Segment[]; active: boolean; onAdd: (text: string, speaker: string) => Promise<void> }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("doctor");
  const [busy, setBusy] = useState(false);
  return (
    <Card title={t("consult.transcript")}>
      <div className="mb-3 max-h-80 space-y-2 overflow-y-auto" aria-live="polite">
        {segments.length === 0 && <p className="text-sm text-muted">{t("consult.transcript_empty")}</p>}
        {segments.map((s) => (
          <p key={s.seq} className="text-sm"><span className="mr-2 rounded bg-neem-50 px-1.5 py-0.5 text-xs text-neem-900">{t(`consult.speaker.${s.speaker}`)}{s.source === "audio" ? " · mic" : ""}</span>{s.text}</p>))}
      </div>
      {active && (
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onAdd(text, speaker); setText(""); } finally { setBusy(false); } }}>
          <select className="h-10 rounded-lg border border-line bg-surface px-2 text-sm" value={speaker} onChange={(e) => setSpeaker(e.target.value)} aria-label={t("consult.speaker")}>
            <option value="doctor">{t("consult.speaker.doctor")}</option><option value="patient">{t("consult.speaker.patient")}</option></select>
          <input className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("consult.type_line")} aria-label={t("consult.type_line")} />
          <Button type="submit" disabled={busy || !text.trim()}>{t("consult.add_line")}</Button>
        </form>)}
    </Card>
  );
}
