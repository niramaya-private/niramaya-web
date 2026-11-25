"use client";
import { useState } from "react";
import type { Segment } from "@/lib/types";
import { useT } from "@/i18n";
import { Button, Card, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Select } from "@/components/app/form";
import { Helper } from "@/components/app/primitives";

/** Heard lines. Every one is a Draft: speech turned to text by a machine, until the doctor confirms the notes. */
export function Transcript({ segments, active, onAdd }: { segments: Segment[]; active: boolean; onAdd: (text: string, speaker: string) => Promise<void> }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("doctor");
  const [busy, setBusy] = useState(false);
  return (
    <Card title={t("consult.transcript")} meta={<StateBadge state="draft" />}>
      <div className="mb-14 max-h-[22rem] overflow-y-auto" aria-live="polite">
        {segments.length === 0 && <Helper>{t("consult.transcript_empty")}</Helper>}
        <ul className="m-0 list-none p-0">
          {segments.map((s) => (
            <li key={s.seq} className="grid grid-cols-[auto_1fr] gap-12 border-b border-rule py-10 last:border-b-0">
              <span className="pt-2 font-num text-micro uppercase tracking-micro text-dim-2">{t(`consult.speaker.${s.speaker}`)}{s.source === "audio" ? ` · ${t("consult.mic")}` : ""}</span>
              <span className="text-body-s leading-[1.45]">{s.text}</span>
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
