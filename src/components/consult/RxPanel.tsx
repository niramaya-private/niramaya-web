"use client";
import { useEffect, useState } from "react";
import { api, ApiError, openFile } from "@/lib/api";
import type { DraftMed, Rx } from "@/lib/types";
import { LANGUAGES, useT } from "@/i18n";
import { Badge, Button, Card, ErrorNote, HoldButton, Notice, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import {Field, Select} from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Helper, SectionLabel } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import { MedicineEditor } from "./MedicineEditor";

const SEV = { critical: "danger", warning: "check", info: "info" } as const;

export function RxPanel({ consultId, enabled, procedureBlocked = false }: { consultId: string; enabled: boolean; procedureBlocked?: boolean }) {
  const { t, err } = useT();
  const [rx, setRx] = useState<Rx | null>(null);
  const [items, setItems] = useState<DraftMed[]>([]);
  const [dirty, setDirty] = useState(false);
  const [acks, setAcks] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState<string | null>(null);
  const [pdfLang, setPdfLang] = useState("");

  const [plan, setPlan] = useState<{ advice: string[]; tests: string[]; follow: number | null }>({ advice: [], tests: [], follow: null });
  const apply = (r: Rx) => { setRx(r); setItems(r.items); setPlan({ advice: r.advice, tests: r.tests ?? [], follow: r.follow_up_days }); setDirty(false); };
  const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
  const reload = async (id?: string) => {
    const rid = id ?? rx?.id;
    if (rid) apply((await api<Rx>(`/api/prescriptions/${rid}`)).data);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (x) { setError(err(x)); if (x instanceof ApiError && x.code === "SAFETY_ACK_REQUIRED") await reload().catch(() => undefined); } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    // look for an existing prescription for this consult, with its safety check. Creating one is the doctor's choice.
    api<Rx | null>(`/api/consults/${consultId}/prescription`)
      .then(async (r) => { if (!r.data) { if (alive) setRx(null); return; } const full = r.data.status === "draft" ? (await api<Rx>(`/api/prescriptions/${r.data.id}`)).data : r.data; if (alive) apply(full); })
      .catch(() => { if (alive) setRx(null); });
    return () => { alive = false; };
  }, [enabled, consultId]);

  if (!enabled) return <Card title={t("rx.title")}><Helper>{t("rx.need_confirm")}</Helper></Card>;
  if (!rx) return (
    <Card title={t("rx.title")}>
      {error && <div className="mb-14"><ErrorNote message={error} /></div>}
      <Button disabled={busy} onClick={() => run(async () => { const r = (await api<Rx>(`/api/consults/${consultId}/prescription`, { method: "POST" })).data; await reload(r.id); })}>{t("rx.create")}</Button>
    </Card>);

  const alerts = rx.safety?.alerts ?? [];
  const needAck = alerts.filter((a) => a.requires_ack);
  const ready = needAck.every((a) => (acks[a.key] ?? "").trim().length >= 5) && !alerts.some((a) => a.blocks_signing);
  const draft = rx.status === "draft";

  return (
    <Card title={`${t("rx.title")} ${rx.number ?? ""}`} meta={<StateBadge state={rx.status === "signed" ? "confirmed" : "draft"} />}>
      <div className="mb-14 flex items-center gap-8">
        <Badge tone={rx.status === "voided" ? "danger" : "neutral"}>{t(`rx.status.${rx.status}`)}</Badge></div>
      {error && <div className="mb-14"><ErrorNote message={error} /></div>}
      <MedicineEditor meds={items} disabled={!draft} onChange={(m) => { setItems(m); setDirty(true); }} />
      {draft && (
        <div className="mt-18 flex flex-col gap-14">
          <Field id="rx-advice" action={<DictateButton onText={(x) => { setPlan({ ...plan, advice: lines(appendText(plan.advice.join("\n"), x, "\n")) }); setDirty(true); }} />} label={t("rx.advice")}>
            <Textarea id="rx-advice" rows={2} value={plan.advice.join("\n")} onChange={(e) => { setPlan({ ...plan, advice: lines(e.target.value) }); setDirty(true); }} />
          </Field>
          <Field id="rx-tests" action={<DictateButton onText={(x) => { setPlan({ ...plan, tests: lines(appendText(plan.tests.join("\n"), x, "\n")) }); setDirty(true); }} />} label={t("rx.tests")}>
            <Textarea id="rx-tests" rows={2} value={plan.tests.join("\n")} onChange={(e) => { setPlan({ ...plan, tests: lines(e.target.value) }); setDirty(true); }} />
          </Field>
          <div className="flex items-center gap-12">
            <SectionLabel>{t("rx.follow_up")}</SectionLabel>
            <Input aria-label={t("rx.follow_up")} className="w-[6rem] py-8 text-body-s" type="number" min={1} max={365} value={plan.follow ?? ""}
              onChange={(e) => { setPlan({ ...plan, follow: e.target.value ? Number(e.target.value) : null }); setDirty(true); }} />
          </div>
        </div>)}
      {draft && (
        <div className="mt-14 flex flex-wrap gap-12">
          <Button disabled={busy || !dirty} onClick={() => run(async () => {
            const { data } = await api<Rx>(`/api/prescriptions/${rx.id}`, { method: "PUT", body: { items, diagnosis: rx.diagnosis, advice: plan.advice, tests: plan.tests, follow_up_days: plan.follow } });
            apply(data); await reload(data.id);
          })}>{t("rx.save")}</Button>
        </div>)}

      {draft && (
        <div className="mt-22 border-t border-rule pt-18">
          <h3 className="m-0 font-disp text-h3 leading-[1.1] tracking-disp">{t("rx.safety")}</h3>
          <p className="m-0 mb-12 mt-6"><Badge tone="draft">{t("rx.rules_draft")}{rx.safety ? ` · ${rx.safety.engine}` : ""}</Badge></p>
          {dirty && <div className="mb-12"><Notice>{t("rx.save_to_recheck")}</Notice></div>}
          {!dirty && (rx.safety?.coverage?.length ?? 0) > 0 && (
            <ul className="m-0 mb-14 list-none p-0" aria-label={t("rx.coverage.title")}>
              {rx.safety!.coverage!.map((c) => (
                <li key={c.drug} className="flex flex-wrap items-center gap-8 border-b border-rule py-8 text-body-s last:border-b-0">
                  <Badge tone={c.level === "full" ? "neutral" : c.level === "partial" ? "draft" : "unknown"}>{t(`rx.coverage.${c.level}`)}</Badge>
                  <span className="font-semibold">{c.drug}</span>
                  {c.level === "partial" && <span className="font-sans text-caption text-dim-2">{t("rx.coverage.matched", { names: c.ingredients.join(" + ") })}</span>}
                </li>))}
            </ul>)}
          {alerts.length === 0 && !dirty && <div className="sev-not-checked rounded-notice border-panel p-14 text-body-s text-dim-2">{t("rx.no_alerts")}</div>}
          <ul className="m-0 flex list-none flex-col gap-10 p-0">
            {alerts.map((a) => (
              <li key={a.key} className={cn("rounded-notice border-panel p-14 text-body-s", a.severity === "critical" ? "sev-stop" : a.severity === "warning" ? "sev-check" : "sev-info")}>
                <div className="flex flex-wrap items-center gap-8"><Badge tone={SEV[a.severity]}>{t(`rx.sev.${a.severity}`)}</Badge>
                  <span className="font-semibold">{a.drug}{a.other ? ` + ${a.other}` : ""}</span><span className="font-num text-micro uppercase tracking-micro text-dim-2">{a.code}</span></div>
                <p className="m-0 mt-6">{a.message}</p>
                {a.requires_ack && (
                  <Field id={`ack-${a.key}`} action={<DictateButton onText={(x) => setAcks({ ...acks, [a.key]: appendText(acks[a.key] ?? "", x) })} />} label={t("rx.reason")} className="mt-10">
                    <Textarea id={`ack-${a.key}`} className="px-18 py-10 text-body-s" rows={2} value={acks[a.key] ?? ""}
                      onChange={(e) => setAcks({ ...acks, [a.key]: e.target.value })} />
                  </Field>)}
              </li>))}
          </ul>
          {(rx.safety?.sources?.length ?? 0) > 0 && <Helper className="mt-10">{t("rx.coverage.source", { name: rx.safety!.sources![0].name, licence: rx.safety!.sources![0].licence })}</Helper>}
          <HoldButton className="mt-14" disabled={busy || dirty || !ready || items.length === 0 || procedureBlocked} onConfirm={() => run(async () => {
            const { data } = await api<Rx>(`/api/prescriptions/${rx.id}/sign`, { body: { acknowledgements: acks } });
            apply({ ...data, safety: undefined });
          })}>{t("rx.sign_hold")}</HoldButton>
          {!ready && needAck.length > 0 && <Helper className="mt-8">{t("rx.sign_blocked")}</Helper>}
          {procedureBlocked && <p className="m-0 mt-8 text-caption font-semibold text-alert">{t("proc.sign_note")}</p>}
        </div>)}

      {rx.status === "signed" && (
        <div className="mt-22 flex flex-col gap-14">
          <div className="flex flex-wrap items-center gap-10">
            <div className="w-[14rem]"><Select className="py-10 pl-14 pr-32 text-body-s" value={pdfLang} onChange={(e) => setPdfLang(e.target.value)} aria-label={t("rx.pdf_language")}>
              <option value="">{t("rx.pdf_default", { lang: rx.language })}</option>
              {Object.keys({ ...LANGUAGES, ta: 1, te: 1, kn: 1, bn: 1, mr: 1, ml: 1 }).map((l) => <option key={l} value={l}>{l}</option>)}</Select></div>
            <Button disabled={busy} onClick={() => run(() => openFile(`/api/prescriptions/${rx.id}/pdf${pdfLang ? `?lang=${pdfLang}` : ""}`))}>{t("rx.open_pdf")}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
              const { data } = await api<{ path: string }>(`/api/prescriptions/${rx.id}/share`, { body: { days: 7 } });
              setShare(`${location.origin}${data.path}`);
            })}>{t("rx.share")}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
              const reason = window.prompt(t("rx.void_prompt"));
              if (reason) apply((await api<Rx>(`/api/prescriptions/${rx.id}/void`, { body: { reason } })).data);
            })}>{t("rx.void")}</Button>
          </div>
          {share && <div className="rounded-notice border-panel border-ink p-14 text-body-s"><Helper className="mb-4">{t("rx.share_note")}</Helper><code className="break-all font-num text-caption">{share}</code></div>}
        </div>)}
    </Card>
  );
}
