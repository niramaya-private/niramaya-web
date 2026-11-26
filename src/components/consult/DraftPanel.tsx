"use client";
import { useEffect, useState } from "react";
import type { Draft, DraftData } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, Card, Notice, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import {Field} from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Helper, SectionLabel } from "@/components/app/primitives";
import { MedicineEditor } from "./MedicineEditor";

const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);

/** The notes the machine drafted. Draft until the doctor confirms; Confirmed is a solid chip and the fields lock. */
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
    <Card title={t("consult.draft")} meta={<StateBadge state={confirmed ? "confirmed" : "draft"} />}>
      <div className="mb-14 flex flex-wrap items-center gap-8">
        {draft && <Badge>{t("consult.engine", { engine: draft.data.engine ?? "?" })}</Badge>}
        {draft?.edited && !confirmed && <Badge tone="draft">{t("consult.edited")}</Badge>}
      </div>
      {!draft || !d ? <Helper>{t("consult.draft_empty")}</Helper> : (
        <div className="flex flex-col gap-14">
          <Field id="draft-complaints" action={confirmed ? undefined : <DictateButton onText={(x) => change({ complaints: lines(appendText(d.complaints.join("\n"), x, "\n")) })} />} label={t("consult.complaints")}>
            <Textarea id="draft-complaints" rows={2} disabled={confirmed} value={d.complaints.join("\n")} onChange={(e) => change({ complaints: lines(e.target.value) })} />
          </Field>
          <Field id="draft-diagnosis" action={confirmed ? undefined : <DictateButton onText={(x) => change({ diagnosis: lines(appendText(d.diagnosis.join("\n"), x, "\n")) })} />} label={t("consult.diagnosis")}>
            <Textarea id="draft-diagnosis" rows={2} disabled={confirmed} value={d.diagnosis.join("\n")} onChange={(e) => change({ diagnosis: lines(e.target.value) })} />
          </Field>
          <details className="rounded-panel border-hair border-rule p-14" open={!confirmed && d.medicines.some((m) => (m.needs_review?.length ?? 0) > 0)}>
            <summary className="cursor-pointer rounded-xs text-body-s font-semibold">{t("consult.medicines")} ({d.medicines.length}) <span className="ml-4 font-sans text-caption font-normal text-dim-2">{confirmed ? "" : t("consult.edit_meds")}</span></summary>
            <ul className="m-0 mt-12 list-none p-0">{d.medicines.map((m, i) => (
              <li key={i} className="flex flex-wrap items-center gap-8 border-b border-rule py-8 text-body-s last:border-b-0"><span className="font-semibold">{m.name}</span><span className="font-num text-caption text-dim-2">{[m.dose_text, m.times.join(" "), m.duration_days ? `${m.duration_days} d` : null].filter(Boolean).join(" · ")}</span>
                {(m.needs_review?.length ?? 0) > 0 && <Badge tone="draft">{t("consult.needs_review")}</Badge>}</li>))}</ul>
            <div className="mt-14"><MedicineEditor meds={d.medicines} disabled={confirmed} onChange={(m) => change({ medicines: m })} /></div>
          </details>
          <Field id="draft-advice" action={confirmed ? undefined : <DictateButton onText={(x) => change({ advice: lines(appendText(d.advice.join("\n"), x, "\n")) })} />} label={t("consult.advice")}>
            <Textarea id="draft-advice" rows={2} disabled={confirmed} value={d.advice.join("\n")} onChange={(e) => change({ advice: lines(e.target.value) })} />
          </Field>
          <Field id="draft-tests" action={confirmed ? undefined : <DictateButton onText={(x) => change({ tests: lines(appendText((d.tests ?? []).join("\n"), x, "\n")) })} />} label={t("consult.tests")}>
            <Textarea id="draft-tests" rows={2} disabled={confirmed} value={(d.tests ?? []).join("\n")} onChange={(e) => change({ tests: lines(e.target.value) })} />
          </Field>
          <div className="flex items-center gap-12">
            <SectionLabel>{t("consult.follow_up")}</SectionLabel>
            <Input aria-label={t("consult.follow_up")} className="w-[6rem] py-8 text-body-s" type="number" min={1} max={365} disabled={confirmed} value={d.follow_up_days ?? ""}
              onChange={(e) => change({ follow_up_days: e.target.value ? Number(e.target.value) : null })} />
          </div>
          {!confirmed && (
            <div className="flex flex-wrap gap-12 border-t border-rule pt-18">
              <Button variant="ghost" disabled={busy || !dirty} onClick={() => { onSave(d); setDirty(false); }}>{t("consult.save")}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => { setDirty(false); onExtract(); }}>{t("consult.extract")}</Button>
              <Button disabled={busy || dirty} onClick={onConfirm}>{t("consult.confirm")}</Button>
            </div>)}
        </div>
      )}
    </Card>
  );
}
