"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Finding, ProcedureCheck, ProcedureInfo } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, ErrorNote, Notice, SeverityBanner, SourceChip } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import {Field, Select} from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { appendText, WithDictate } from "@/components/app/DictateButton";
import { Helper, SectionLabel } from "@/components/app/primitives";

const AREAS = ["head", "eye", "ear", "nose", "mouth", "neck", "chest", "heart", "lung", "abdomen", "back", "spine", "pelvis", "shoulder", "arm", "elbow", "wrist", "hand", "hip", "thigh", "knee", "leg", "ankle", "foot", "skin", "other"];
const SIDES = ["left", "right", "both"] as const;

/** Plan a procedure, run the deterministic safety check, and record a written reason for every Stop. Never says safe. */
export function ProcedurePanel({ consultId, patientId, enabled, onChange }: { consultId: string; patientId: string; enabled: boolean; onChange?: (blocked: boolean) => void }) {
  const { t, err } = useT();
  const [q, setQ] = useState("");
  const [options, setOptions] = useState<ProcedureInfo[]>([]);
  const [picked, setPicked] = useState<ProcedureInfo | null>(null);
  const [area, setArea] = useState("");
  const [side, setSide] = useState<(typeof SIDES)[number] | "">("");
  const [check, setCheck] = useState<ProcedureCheck | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const publish = useCallback((c: ProcedureCheck | null) => { setCheck(c); onChange?.(!!c && !c.can_proceed); }, [onChange]);
  useEffect(() => { // pick up an earlier check for this consult
    if (!enabled) return;
    api<ProcedureCheck | null>(`/api/consults/${consultId}/procedure-check`).then((r) => { if (r.data) { publish(r.data); setQ(r.data.procedure); setPicked({ id: "", name: r.data.procedure, category: "", aliases: [], laterality: false, bleeding_risk: "" }); } }).catch(() => undefined);
  }, [consultId, enabled, publish]);
  useEffect(() => {
    if (q.trim().length < 2 || picked?.name === q) { setOptions([]); return; }
    const id = setTimeout(() => api<ProcedureInfo[]>(`/api/procedures?q=${encodeURIComponent(q)}`).then((r) => setOptions(r.data)).catch(() => setOptions([])), 200);
    return () => clearTimeout(id);
  }, [q, picked]);

  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(null); try { await fn(); } catch (x) { setError(err(x)); } finally { setBusy(false); } };
  const savePlanAndCheck = () => run(async () => {
    await api(`/api/consults/${consultId}/plan`, { method: "PUT", body: { procedure: q.trim(), procedure_id: picked?.id ?? null, body_area: area ? [{ area, side: side || null }] : [] } });
    publish((await api<ProcedureCheck>(`/api/consults/${consultId}/procedure-check`, { method: "POST" })).data);
    setConfirmed(false);
  });
  const record = (f: Finding) => run(async () => {
    publish((await api<ProcedureCheck>(`/api/procedure-checks/${check!.id}/override`, { body: { finding_key: f.key, reason: reasons[f.key] ?? "" } })).data);
  });
  const confirmPlan = () => run(async () => { await api(`/api/consults/${consultId}/plan/confirm`, { method: "POST" }); setConfirmed(true); });

  if (!enabled) return null;
  const needsSide = picked?.laterality ?? false;
  const stops = check?.findings.filter((f) => f.severity === "stop") ?? [];
  const rest = check?.findings.filter((f) => f.severity !== "stop" && f.severity !== "not_checked") ?? [];
  const unchecked = check?.findings.filter((f) => f.severity === "not_checked") ?? [];
  const sourceRow = (f: Finding) => (
    <div className="mt-8 flex flex-wrap items-center gap-8">
      {f.sources.map((s) => <SourceChip key={s.id} label={`${s.type}: ${s.label}`} />)}
      {f.patient_answer && <Badge tone={f.patient_answer === "no" ? "check" : "info"}>{t("proc.patient_said", { answer: t(`proc.answer.${f.patient_answer}`) })}</Badge>}
      <span className="font-num text-micro uppercase tracking-micro text-dim-2">{f.rule_id}</span>
    </div>
  );

  return (
    <Card title={t("proc.title")} className={cn(check && !check.can_proceed && "border-alert")}>
      {error && <div className="mb-14"><ErrorNote message={error} /></div>}
      <div className="grid gap-14 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <div className="relative">
          <Field id="proc" label={t("proc.planned")}>
            <Input id="proc" value={q} onChange={(e) => { setQ(e.target.value); setPicked(null); }} placeholder={t("proc.placeholder")} autoComplete="off" className="py-10 text-body-s" />
          </Field>
          {options.length > 0 && (
            <ul role="listbox" className="absolute z-20 mt-4 max-h-64 w-full list-none overflow-auto rounded-panel border-panel border-ink bg-bg p-6">
              {options.map((o) => (
                <li key={o.id}><button type="button" role="option" aria-selected={false} className="flex w-full items-center justify-between gap-12 rounded-sm bg-transparent px-12 py-8 text-left text-body-s transition-colors duration-hover ease-out hover:bg-ink-wash"
                  onClick={() => { setPicked(o); setQ(o.name); setOptions([]); }}>{o.name}<span className="font-num text-micro uppercase tracking-micro text-dim-2">{o.category}</span></button></li>))}
            </ul>)}
        </div>
        <Field id="area" label={t("proc.area")}>
          <Select id="area" value={area} onChange={(e) => setArea(e.target.value)} className="py-10 pl-18 text-body-s">
            <option value="">{t("proc.area_none")}</option>{AREAS.map((a) => <option key={a} value={a}>{a}</option>)}</Select>
        </Field>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-8 p-0 font-sans text-body-s font-medium">{t("proc.side")}{needsSide ? " *" : ""}</legend>
          <div className="flex gap-6">{SIDES.map((s) => (
            <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}
              className={cn("flex-1 rounded-pill border-panel border-ink px-12 py-10 font-sans text-caption font-semibold transition-colors duration-hover ease-out", side === s ? "bg-ink text-bg" : "bg-transparent text-ink hover:bg-ink-wash")}>{t(`proc.side.${s}`)}</button>))}</div>
        </fieldset>
        <Button disabled={busy || q.trim().length < 2} onClick={savePlanAndCheck}>{check ? t("proc.run_again") : t("proc.run")}</Button>
      </div>

      {check && (
        <div className="mt-22 flex flex-col gap-12" aria-live="polite">
          {check.summary === "stop" && stops.some((f) => !f.override?.resolved) && (
            <div role="alert" className="sev-stop rounded-notice border-panel p-18">
              <p className="m-0 font-disp text-h3 leading-[1.1] tracking-disp text-alert">{t("proc.stop_title")}</p>
              <p className="m-0 mt-4 text-body-s">{check.procedure}. {t("proc.stop_sub", { n: check.open_stops })}</p>
            </div>)}
          {check.summary === "nothing_found" && <Notice>{t("proc.nothing_found")}</Notice>}
          {stops.map((f) => (
            <SeverityBanner key={f.key} severity={f.override?.resolved ? "resolved" : "stop"} title={f.title}>
              <p className="m-0">{f.why}</p>
              {sourceRow(f)}
              {f.override ? (
                <p className="m-0 mt-10 text-body-s text-ink"><strong>{t("proc.reason_recorded")}</strong> {f.override.reason}
                  {f.override.approval && !f.override.resolved && <> <Badge tone="check">{t(`proc.second.${f.override.approval}`)}</Badge></>}</p>
              ) : (
                <div className="mt-10 flex flex-wrap items-start gap-10">
                  <div className="min-w-[16rem] flex-1">
                    <WithDictate onText={(x) => setReasons({ ...reasons, [f.key]: appendText(reasons[f.key] ?? "", x) })}>
                      <Textarea aria-label={t("proc.reason")} rows={2} placeholder={t("proc.reason_ph")} value={reasons[f.key] ?? ""} onChange={(e) => setReasons({ ...reasons, [f.key]: e.target.value })} className="px-18 py-10 pr-[44px] text-body-s" />
                    </WithDictate>
                  </div>
                  <Button variant="ghost" disabled={busy || (reasons[f.key] ?? "").trim().length < 10} onClick={() => record(f)}>{t("proc.record")}</Button>
                </div>)}
            </SeverityBanner>))}
          {rest.map((f) => (
            <SeverityBanner key={f.key} severity={f.severity} title={f.title}>
              <p className="m-0">{f.why}</p>
              {sourceRow(f)}
            </SeverityBanner>))}
          {unchecked.length > 0 && (
            <SeverityBanner severity="not_checked" title={t("proc.not_checked", { n: unchecked.length })}>
              <ul className="m-0 list-disc pl-18">{unchecked.map((f) => <li key={f.key}>{f.title}</li>)}</ul>
            </SeverityBanner>)}
          <SectionLabel>{t("proc.checked", { list: check.coverage.checked.join(", ") || "-" })}</SectionLabel>
          <Notice tone="check">{check.notice} {check.patient_asked > 0 && t("proc.patient_asked", { a: check.patient_answered, n: check.patient_asked })}</Notice>
          <div className="flex flex-wrap items-center gap-14">
            <Button disabled={busy || !check.can_proceed || confirmed} onClick={confirmPlan}>{confirmed ? t("proc.plan_confirmed") : t("proc.confirm_plan")}</Button>
            {!check.can_proceed && <span className="text-body-s font-semibold text-alert">{t("proc.blocked", { n: check.open_stops })}</span>}
            <SectionLabel>{t("proc.patient_link", { id: patientId.slice(0, 8) })}</SectionLabel>
          </div>
        </div>)}
    </Card>
  );
}
