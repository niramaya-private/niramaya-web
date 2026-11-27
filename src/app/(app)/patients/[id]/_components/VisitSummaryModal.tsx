"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { VisitSummaryDoc } from "@/lib/care";
import { useT } from "@/i18n";
import { Badge, Button, SourceChip, StateBadge } from "@/components/ui";
import { Segmented } from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";
import { Modal, Notice, Skeleton } from "@/components/app/primitives";

/** The plain language summary of a signed prescription: generate in English or Hindi, edit the lines, release to the patient. */
export function VisitSummaryModal({ rxId, number, onClose }: { rxId: string; number: string | null; onClose: () => void }) {
  const { t, err } = useT();
  const cite = (v: string) => { const k = `care.cite.${v}`; const s = t(k); return s === k ? v : s; };
  const [doc, setDoc] = useState<VisitSummaryDoc | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [lines, setLines] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/prescriptions/${rxId}/visit-summary`;

  useEffect(() => {
    api<VisitSummaryDoc>(base).then((r) => { setDoc(r.data); setLang(r.data.language); }).catch((x) => { if (!(x instanceof ApiError && x.status === 404)) setError(err(x)); }).finally(() => setLoaded(true));
  }, [base, err]);

  const shown = (d: VisitSummaryDoc) => d.lines.map((l) => (d.language === "hi" && l.text_local ? l.text_local : l.text));
  async function run(fn: () => Promise<VisitSummaryDoc>) {
    setBusy(true); setError(null);
    try { const d = await fn(); setDoc(d); setLines(null); } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const generate = () => run(async () => (await api<VisitSummaryDoc>(`${base}/generate`, { body: { language: lang } })).data);
  const release = () => run(async () => {
    if (lines && doc) await api(base, { method: "PATCH", body: { lines: lines.filter((l) => l.trim()) } });
    return (await api<VisitSummaryDoc>(`${base}/release`, { body: { language: doc?.language ?? lang } })).data;
  });
  const save = () => run(async () => (await api<VisitSummaryDoc>(base, { method: "PATCH", body: { lines: (lines ?? []).filter((l) => l.trim()) } })).data);
  const released = doc?.status === "released";

  return (
    <Modal open onClose={onClose} title={`${t("care.summary.title")} ${number ?? ""}`}
      footer={doc && !released ? <>
        <Button variant="ghost" disabled={busy || !lines} onClick={save}>{t("care.summary.save")}</Button>
        <Button disabled={busy} onClick={release}>{t("care.summary.release")}</Button>
      </> : undefined}>
      <div className="flex flex-col gap-16">
        {!loaded && <Skeleton className="h-80 w-full" />}
        {loaded && !released && (
          <div className="flex flex-wrap items-center justify-between gap-12">
            <Segmented name="vs-lang" ariaLabel={t("care.summary.language")} value={lang} onChange={setLang} options={[{ value: "en", label: "English" }, { value: "hi", label: "हिन्दी" }]} />
            <Button size="xs" variant={doc ? "ghost" : "primary"} disabled={busy} onClick={generate}>{doc ? t("care.summary.regenerate") : t("care.summary.generate")}</Button>
          </div>
        )}
        {doc && (
          <>
            <div className="flex flex-wrap items-center gap-8">
              {released ? <Badge tone="confirmed">{t("care.summary.released")}</Badge> : <StateBadge state="draft" />}
              {doc.machine_translated && <Badge tone="draft">{t("chart.machine_translated")}</Badge>}
            </div>
            {released || !lines ? (
              <ul className="m-0 flex list-none flex-col gap-12 p-0">
                {shown(doc).map((l, i) => (
                  <li key={i} className="flex flex-wrap items-start justify-between gap-12 font-sans text-body-s text-ink">
                    <span className="min-w-0 flex-1 break-words">{l}</span>
                    {doc.lines[i].cite ? <SourceChip label={cite(doc.lines[i].cite?.field ?? doc.lines[i].cite?.type ?? "")} /> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col gap-12">
                {lines.map((l, i) => <Textarea key={i} aria-label={`${t("care.summary.line")} ${i + 1}`} rows={2} value={l} onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value : x)))} />)}
              </div>
            )}
            {!released && !lines && <div><Button size="xs" variant="ghost" onClick={() => setLines(shown(doc))}>{t("care.edit")}</Button></div>}
          </>
        )}
        {loaded && !doc && !error && <p className="m-0 font-sans text-body-s text-dim-2">{t("care.summary.none")}</p>}
        {error && <Notice title={error} />}
      </div>
    </Modal>
  );
}
