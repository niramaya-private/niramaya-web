"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Finding, ProcedureCheck, ProcedureInfo } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, Card, ErrorNote, Notice, SeverityBanner, SourceChip } from "@/components/ui";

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

  return (
    <Card title={t("proc.title")} className={check && !check.can_proceed ? "border-stop" : ""}>
      <p className="mb-3 text-sm text-muted">{t("proc.purpose")}</p>
      {error && <div className="mb-3"><ErrorNote message={error} /></div>}
      <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <div className="relative">
          <label htmlFor="proc" className="mb-1 block text-sm font-medium text-muted">{t("proc.planned")}</label>
          <input id="proc" value={q} onChange={(e) => { setQ(e.target.value); setPicked(null); }} placeholder={t("proc.placeholder")} autoComplete="off"
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-neem-600" />
          {options.length > 0 && (
            <ul role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-line bg-surface shadow-lg">
              {options.map((o) => (
                <li key={o.id}><button type="button" role="option" aria-selected={false} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-neem-50"
                  onClick={() => { setPicked(o); setQ(o.name); setOptions([]); }}>{o.name}<span className="text-xs text-muted">{o.category}</span></button></li>))}
            </ul>)}
        </div>
        <div>
          <label htmlFor="area" className="mb-1 block text-sm font-medium text-muted">{t("proc.area")}</label>
          <select id="area" value={area} onChange={(e) => setArea(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm">
            <option value="">{t("proc.area_none")}</option>{AREAS.map((a) => <option key={a} value={a}>{a}</option>)}</select>
        </div>
        <fieldset>
          <legend className="mb-1 block text-sm font-medium text-muted">{t("proc.side")}{needsSide ? " *" : ""}</legend>
          <div className="flex gap-1">{SIDES.map((s) => (
            <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}
              className={`press h-10 flex-1 rounded-lg border text-sm ${side === s ? "border-neem-600 bg-neem-50 font-medium text-neem-700" : "border-line bg-surface"}`}>{t(`proc.side.${s}`)}</button>))}</div>
        </fieldset>
        <Button disabled={busy || q.trim().length < 2} onClick={savePlanAndCheck}>{check ? t("proc.run_again") : t("proc.run")}</Button>
      </div>
      <p className="mt-2 text-xs text-muted">{t("proc.patient_side_note")}</p>

      {check && (
        <div className="mt-5 space-y-3" aria-live="polite">
          {check.summary === "stop" && stops.some((f) => !f.override?.resolved) && (
            <div role="alert" className="rounded-lg border border-stop bg-stop-bg px-4 py-3">
              <p className="font-display text-xl font-semibold text-stop">{t("proc.stop_title")}</p>
              <p className="text-sm">{check.procedure}. {t("proc.stop_sub", { n: check.open_stops })}</p>
            </div>)}
          {check.summary === "nothing_found" && <Notice>{t("proc.nothing_found")}</Notice>}
          {stops.map((f) => (
            <SeverityBanner key={f.key} severity={f.override?.resolved ? "resolved" : "stop"} title={f.title}>
              <p>{f.why}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {f.sources.map((s) => <SourceChip key={s.id} label={`${s.type}: ${s.label}`} />)}
                {f.patient_answer && <Badge tone={f.patient_answer === "no" ? "check" : "info"}>{t("proc.patient_said", { answer: t(`proc.answer.${f.patient_answer}`) })}</Badge>}
                <span className="font-data text-xs text-muted">{f.rule_id}</span>
              </div>
              {f.override ? (
                <p className="mt-2 text-sm text-ink"><strong>{t("proc.reason_recorded")}</strong> {f.override.reason}
                  {f.override.approval && !f.override.resolved && <Badge tone="check">{t(`proc.second.${f.override.approval}`)}</Badge>}</p>
              ) : (
                <div className="mt-2 flex flex-wrap items-start gap-2">
                  <textarea aria-label={t("proc.reason")} rows={2} placeholder={t("proc.reason_ph")} value={reasons[f.key] ?? ""} onChange={(e) => setReasons({ ...reasons, [f.key]: e.target.value })}
                    className="min-w-[16rem] flex-1 rounded-md border border-line bg-surface p-2 text-sm text-ink" />
                  <Button variant="ghost" disabled={busy || (reasons[f.key] ?? "").trim().length < 10} onClick={() => record(f)}>{t("proc.record")}</Button>
                </div>)}
            </SeverityBanner>))}
          {rest.map((f) => (
            <SeverityBanner key={f.key} severity={f.severity} title={f.title}>
              <p>{f.why}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">{f.sources.map((s) => <SourceChip key={s.id} label={`${s.type}: ${s.label}`} />)}
                {f.patient_answer && <Badge tone="info">{t("proc.patient_said", { answer: t(`proc.answer.${f.patient_answer}`) })}</Badge>}
                <span className="font-data text-xs text-muted">{f.rule_id}</span></div>
            </SeverityBanner>))}
          {unchecked.length > 0 && (
            <SeverityBanner severity="not_checked" title={t("proc.not_checked", { n: unchecked.length })}>
              <ul className="list-disc pl-5">{unchecked.map((f) => <li key={f.key}>{f.title}</li>)}</ul>
            </SeverityBanner>)}
          <p className="text-xs text-muted">{t("proc.checked", { list: check.coverage.checked.join(", ") || "-" })}</p>
          <Notice tone="check">{check.notice} {check.patient_asked > 0 && t("proc.patient_asked", { a: check.patient_answered, n: check.patient_asked })}</Notice>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={busy || !check.can_proceed || confirmed} onClick={confirmPlan}>{confirmed ? t("proc.plan_confirmed") : t("proc.confirm_plan")}</Button>
            {!check.can_proceed && <span className="text-sm text-stop">{t("proc.blocked", { n: check.open_stops })}</span>}
            <span className="text-xs text-muted">{t("proc.patient_link", { id: patientId.slice(0, 8) })}</span>
          </div>
        </div>)}
    </Card>
  );
}
