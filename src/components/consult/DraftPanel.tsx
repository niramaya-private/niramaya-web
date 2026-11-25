"use client";
import { useEffect, useState } from "react";
import type { Draft, DraftData } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, Card, StateBadge } from "@/components/ui";
import { MedicineEditor } from "./MedicineEditor";

const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
const box = "w-full rounded-md border border-line bg-surface p-2 text-sm";

export function DraftPanel({ draft, busy, onDirty, onSave, onExtract, onConfirm }: {
  draft: Draft | null; busy: boolean; onDirty?: (d: boolean) => void; onSave: (d: DraftData) => void; onExtract: () => void; onConfirm: () => void;
}) {
  const { t } = useT();
  const [d, setD] = useState<DraftData | null>(draft?.data ?? null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) setD(draft?.data ?? null); }, [draft, dirty]);
  useEffect(() => { onDirty?.(dirty); }, [dirty, onDirty]);
  const confirmed = draft?.status === "confirmed";
  const change = (p: Partial<DraftData>) => { setD({ ...(d as DraftData), ...p }); setDirty(true); };

  return (
    <Card title={t("consult.draft")}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <StateBadge state={confirmed ? "confirmed" : "draft"} />
        {draft && <Badge>{t("consult.engine", { engine: draft.data.engine ?? "?" })}</Badge>}
        {draft?.edited && !confirmed && <Badge tone="draft">{t("consult.edited")}</Badge>}
      </div>
      {!draft || !d ? <p className="text-sm text-muted">{t("consult.draft_empty")}</p> : (
        <div className="space-y-3">
          {!confirmed && <p className="rounded-lg bg-draft-bg px-3 py-2 text-sm text-draft">{t("consult.draft_note")}</p>}
          <label className="block text-sm font-medium">{t("consult.complaints")}
            <textarea className={box} rows={2} disabled={confirmed} value={d.complaints.join("\n")} onChange={(e) => change({ complaints: lines(e.target.value) })} /></label>
          <label className="block text-sm font-medium">{t("consult.diagnosis")}
            <textarea className={box} rows={2} disabled={confirmed} value={d.diagnosis.join("\n")} onChange={(e) => change({ diagnosis: lines(e.target.value) })} /></label>
          <details className="rounded-lg border border-line p-3" open={!confirmed && d.medicines.some((m) => (m.needs_review?.length ?? 0) > 0)}>
            <summary className="cursor-pointer text-sm font-medium">{t("consult.medicines")} ({d.medicines.length}) <span className="ml-1 text-xs font-normal text-muted">{confirmed ? "" : t("consult.edit_meds")}</span></summary>
            <ul className="mt-2 space-y-1 text-sm">{d.medicines.map((m, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2"><span className="font-medium">{m.name}</span><span className="font-data text-xs text-muted">{[m.dose_text, m.times.join(" "), m.duration_days ? `${m.duration_days} d` : null].filter(Boolean).join(" · ")}</span>
                {(m.needs_review?.length ?? 0) > 0 && <Badge tone="check">{t("consult.needs_review")}</Badge>}</li>))}</ul>
            <div className="mt-3"><MedicineEditor meds={d.medicines} disabled={confirmed} onChange={(m) => change({ medicines: m })} /></div>
          </details>
          <label className="block text-sm font-medium">{t("consult.advice")}
            <textarea className={box} rows={2} disabled={confirmed} value={d.advice.join("\n")} onChange={(e) => change({ advice: lines(e.target.value) })} /></label>
          <label className="block text-sm font-medium">{t("consult.tests")}
            <textarea className={box} rows={2} disabled={confirmed} value={(d.tests ?? []).join("\n")} onChange={(e) => change({ tests: lines(e.target.value) })} /></label>
          <label className="block text-sm font-medium">{t("consult.follow_up")}
            <input className="ml-2 h-9 w-24 rounded-md border border-line px-2 text-sm" type="number" min={1} max={365} disabled={confirmed} value={d.follow_up_days ?? ""}
              onChange={(e) => change({ follow_up_days: e.target.value ? Number(e.target.value) : null })} /></label>
          {!confirmed && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || !dirty} onClick={() => { onSave(d); setDirty(false); }}>{t("consult.save")}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => { setDirty(false); onExtract(); }}>{t("consult.extract")}</Button>
              <Button disabled={busy || dirty} onClick={onConfirm}>{t("consult.confirm")}</Button>
            </div>)}
        </div>
      )}
    </Card>
  );
}
