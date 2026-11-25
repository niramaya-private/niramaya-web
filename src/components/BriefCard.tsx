"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Badge, Card, ErrorNote, Loading, Notice, StateBadge } from "@/components/ui";
import { Helper, SectionLabel } from "@/components/app/primitives";

interface Brief {
  generated_at: string; window_days: number; note: string; attention: string[];
  medicines: { text: string; adherence: number | null; low: boolean; taken: number; expected_doses: number; missed: number }[];
  vitals: { type: string; last: string; flag: string; abnormal: number; readings: number }[];
  labs: { text: string; flag: string }[]; labs_waiting_review: number;
  open_care: { text: string; kind: string; status: string; overdue: boolean }[];
  last_visit: { when: string; diagnosis: string[]; medicines: string[]; number: string | null } | null;
}

const rowCls = "flex items-baseline justify-between gap-12 border-b border-rule py-8 text-body-s last:border-b-0";

/** What changed since last time, from the record, each line with its source. A summary of the record, never advice. */
export function BriefCard({ patientId }: { patientId: string }) {
  const { t, err } = useT();
  const [b, setB] = useState<Brief | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api<Brief>(`/api/patients/${patientId}/brief`).then((r) => { if (alive) setB(r.data); }).catch((x) => { if (alive) setError(err(x)); });
    return () => { alive = false; };
  }, [patientId, err]);
  if (error) return <ErrorNote message={error} />;
  if (!b) return <Card title={t("brief.title")}><Loading /></Card>;
  const pct = (n: number | null) => (n == null ? "-" : `${Math.round(n * 100)}%`);
  return (
    <Card title={t("brief.title")} meta={<StateBadge state="draft" />}>
      <Helper className="mb-14">{t("brief.note", { days: b.window_days })}</Helper>
      {b.attention.length > 0 ? (
        <ul className="m-0 mb-18 flex list-none flex-col gap-6 p-0" aria-label={t("brief.attention")}>{b.attention.map((a) => <li key={a}><Notice tone="check">{a}</Notice></li>)}</ul>
      ) : <div className="mb-18 rounded-notice border-panel border-dashed border-dim p-14 text-body-s text-dim-2">{t("brief.nothing")}</div>}
      <div className="grid gap-x-32 gap-y-22 md:grid-cols-2">
        <section><SectionLabel className="mb-6">{t("brief.adherence")}</SectionLabel>
          {b.medicines.length === 0 ? <Helper>{t("common.none")}</Helper> : <ul className="m-0 list-none p-0">{b.medicines.map((m) => <li key={m.text} className={rowCls}><span>{m.text}</span><span className="whitespace-nowrap font-num">{m.low && <Badge tone="draft">{t("brief.low")}</Badge>} {pct(m.adherence)} <span className="text-caption text-dim-2">({m.taken}/{m.expected_doses})</span></span></li>)}</ul>}
        </section>
        <section><SectionLabel className="mb-6">{t("brief.vitals")}</SectionLabel>
          {b.vitals.length === 0 ? <Helper>{t("common.none")}</Helper> : <ul className="m-0 list-none p-0">{b.vitals.map((v) => <li key={v.type} className={rowCls}><span className="capitalize">{v.type.replace("_", " ")}</span><span className="text-right"><span className="font-num">{v.last}</span> {v.flag !== "normal" && <Badge tone={v.flag === "unknown" ? "unknown" : "check"}>{v.flag}</Badge>} <span className="text-caption text-dim-2">{t("brief.readings", { n: v.readings, bad: v.abnormal })}</span></span></li>)}</ul>}
        </section>
        <section><SectionLabel className="mb-6">{t("brief.labs")}</SectionLabel>
          {b.labs.length === 0 ? <Helper>{t("brief.no_labs")}</Helper> : <ul className="m-0 list-none p-0">{b.labs.slice(0, 6).map((l) => <li key={l.text} className={rowCls}><span>{l.text}</span>{l.flag !== "normal" && <Badge tone={l.flag === "unknown" ? "unknown" : "check"}>{l.flag}</Badge>}</li>)}</ul>}
          {b.labs_waiting_review > 0 && <p className="m-0 mt-8 text-caption font-semibold">{t("brief.waiting", { n: b.labs_waiting_review })}</p>}
        </section>
        <section><SectionLabel className="mb-6">{t("brief.last_visit")}</SectionLabel>
          {b.last_visit ? <p className="m-0 text-body-s">{new Date(b.last_visit.when).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}{b.last_visit.diagnosis.length ? `: ${b.last_visit.diagnosis.join(", ")}` : ""}{b.last_visit.medicines.length ? `. ${b.last_visit.medicines.join(", ")}` : ""}</p> : <Helper>{t("brief.first_visit")}</Helper>}
          {b.open_care.length > 0 && <ul className="m-0 mt-8 list-none p-0">{b.open_care.map((c) => <li key={c.text + c.kind} className={rowCls}><span>{c.text}</span>{c.overdue ? <Badge tone="check">{t("brief.overdue")}</Badge> : <Badge>{t(`brief.care.${c.status}`)}</Badge>}</li>)}</ul>}
        </section>
      </div>
    </Card>
  );
}
