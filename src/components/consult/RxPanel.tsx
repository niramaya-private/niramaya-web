"use client";
import { useEffect, useState } from "react";
import { api, ApiError, openFile } from "@/lib/api";
import type { DraftMed, Rx } from "@/lib/types";
import { LANGUAGES, useT } from "@/i18n";
import { Badge, Button, Card, ErrorNote, HoldButton, StateBadge } from "@/components/ui";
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

  if (!enabled) return <Card title={t("rx.title")}><p className="text-sm text-muted">{t("rx.need_confirm")}</p></Card>;
  if (!rx) return (
    <Card title={t("rx.title")}>
      {error && <div className="mb-3"><ErrorNote message={error} /></div>}
      <Button disabled={busy} onClick={() => run(async () => { const r = (await api<Rx>(`/api/consults/${consultId}/prescription`, { method: "POST" })).data; await reload(r.id); })}>{t("rx.create")}</Button>
    </Card>);

  const alerts = rx.safety?.alerts ?? [];
  const needAck = alerts.filter((a) => a.requires_ack);
  const ready = needAck.every((a) => (acks[a.key] ?? "").trim().length >= 5) && !alerts.some((a) => a.blocks_signing);
  const draft = rx.status === "draft";

  return (
    <Card title={`${t("rx.title")} ${rx.number ?? ""}`}>
      <div className="mb-3 flex items-center gap-2"><StateBadge state={rx.status === "signed" ? "confirmed" : "draft"} />
        <Badge tone={rx.status === "voided" ? "danger" : "neutral"}>{t(`rx.status.${rx.status}`)}</Badge></div>
      {error && <div className="mb-3"><ErrorNote message={error} /></div>}
      <MedicineEditor meds={items} disabled={!draft} onChange={(m) => { setItems(m); setDirty(true); }} />
      {draft && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium">{t("rx.advice")}
            <textarea className="mt-1 w-full rounded-md border border-line bg-surface p-2 text-sm" rows={2} value={plan.advice.join("\n")}
              onChange={(e) => { setPlan({ ...plan, advice: lines(e.target.value) }); setDirty(true); }} /></label>
          <label className="block text-sm font-medium">{t("rx.tests")}
            <textarea className="mt-1 w-full rounded-md border border-line bg-surface p-2 text-sm" rows={2} value={plan.tests.join("\n")}
              onChange={(e) => { setPlan({ ...plan, tests: lines(e.target.value) }); setDirty(true); }} /></label>
          <label className="block text-sm font-medium">{t("rx.follow_up")}
            <input className="ml-2 h-9 w-24 rounded-md border border-line px-2 text-sm" type="number" min={1} max={365} value={plan.follow ?? ""}
              onChange={(e) => { setPlan({ ...plan, follow: e.target.value ? Number(e.target.value) : null }); setDirty(true); }} /></label>
        </div>)}
      {draft && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={busy || !dirty} onClick={() => run(async () => {
            const { data } = await api<Rx>(`/api/prescriptions/${rx.id}`, { method: "PUT", body: { items, diagnosis: rx.diagnosis, advice: plan.advice, tests: plan.tests, follow_up_days: plan.follow } });
            apply(data); await reload(data.id);
          })}>{t("rx.save")}</Button>
        </div>)}

      {draft && (
        <div className="mt-5">
          <h3 className="mb-1 text-sm font-semibold">{t("rx.safety")}</h3>
          <p className="mb-2 text-xs text-muted">{t("rx.safety_note")}{rx.safety ? ` (${rx.safety.engine})` : ""}</p>
          {dirty && <p className="mb-2 text-sm text-draft">{t("rx.save_to_recheck")}</p>}
          {!dirty && (rx.safety?.coverage?.length ?? 0) > 0 && (
            <ul className="mb-3 space-y-1 text-sm" aria-label={t("rx.coverage.title")}>
              {rx.safety!.coverage!.map((c) => (
                <li key={c.drug} className="flex flex-wrap items-center gap-2">
                  <Badge tone={c.level === "full" ? "neutral" : c.level === "partial" ? "draft" : "danger"}>{t(`rx.coverage.${c.level}`)}</Badge>
                  <span className="font-medium">{c.drug}</span>
                  {c.level === "partial" && <span className="text-xs text-muted">{t("rx.coverage.matched", { names: c.ingredients.join(" + ") })}</span>}
                </li>))}
            </ul>)}
          {alerts.length === 0 && !dirty && <p className="rounded-lg border border-dashed border-muted/60 px-3 py-2 text-sm text-muted">{t("rx.no_alerts")}</p>}
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li key={a.key} className="rounded-lg border border-line p-3 text-sm">
                <div className="flex items-center gap-2"><Badge tone={SEV[a.severity]}>{t(`rx.sev.${a.severity}`)}</Badge>
                  <span className="font-medium">{a.drug}{a.other ? ` + ${a.other}` : ""}</span><span className="text-xs text-muted">{a.code}</span></div>
                <p className="mt-1">{a.message}</p>
                {a.requires_ack && (
                  <label className="mt-2 block text-xs text-muted">{t("rx.reason")}
                    <textarea className="mt-1 w-full rounded-md border border-line bg-surface p-2 text-sm text-ink" rows={2} value={acks[a.key] ?? ""}
                      onChange={(e) => setAcks({ ...acks, [a.key]: e.target.value })} /></label>)}
              </li>))}
          </ul>
          {(rx.safety?.sources?.length ?? 0) > 0 && <p className="mt-2 text-xs text-muted">{t("rx.coverage.source", { name: rx.safety!.sources![0].name, licence: rx.safety!.sources![0].licence })}</p>}
          <HoldButton className="mt-3" disabled={busy || dirty || !ready || items.length === 0 || procedureBlocked} onConfirm={() => run(async () => {
            const { data } = await api<Rx>(`/api/prescriptions/${rx.id}/sign`, { body: { acknowledgements: acks } });
            apply({ ...data, safety: undefined });
          })}>{t("rx.sign_hold")}</HoldButton>
          {!ready && needAck.length > 0 && <p className="mt-1 text-xs text-muted">{t("rx.sign_blocked")}</p>}
          {procedureBlocked && <p className="mt-1 text-xs text-stop">{t("proc.sign_note")}</p>}
        </div>)}

      {rx.status === "signed" && (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select className="h-10 rounded-lg border border-line bg-surface px-2 text-sm" value={pdfLang} onChange={(e) => setPdfLang(e.target.value)} aria-label={t("rx.pdf_language")}>
              <option value="">{t("rx.pdf_default", { lang: rx.language })}</option>
              {Object.keys({ ...LANGUAGES, ta: 1, te: 1, kn: 1, bn: 1, mr: 1, ml: 1 }).map((l) => <option key={l} value={l}>{l}</option>)}</select>
            <Button disabled={busy} onClick={() => run(() => openFile(`/api/prescriptions/${rx.id}/pdf${pdfLang ? `?lang=${pdfLang}` : ""}`))}>{t("rx.open_pdf")}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
              const { data } = await api<{ path: string }>(`/api/prescriptions/${rx.id}/share`, { body: { days: 7 } });
              setShare(`${location.origin}${data.path}`);
            })}>{t("rx.share")}</Button>
            <Button variant="danger" disabled={busy} onClick={() => run(async () => {
              const reason = window.prompt(t("rx.void_prompt"));
              if (reason) apply((await api<Rx>(`/api/prescriptions/${rx.id}/void`, { body: { reason } })).data);
            })}>{t("rx.void")}</Button>
          </div>
          {share && <div className="rounded-lg bg-neem-50 p-3 text-sm"><p className="mb-1 text-xs text-muted">{t("rx.share_note")}</p><code className="break-all" data-testid="share-url">{share}</code></div>}
        </div>)}
    </Card>
  );
}
