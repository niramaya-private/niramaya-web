"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Badge, Card, ErrorNote, Loading, StateBadge } from "@/components/ui";

interface Brief {
  generated_at: string; window_days: number; note: string; attention: string[];
  medicines: { text: string; adherence: number | null; low: boolean; taken: number; expected_doses: number; missed: number }[];
  vitals: { type: string; last: string; flag: string; abnormal: number; readings: number }[];
  labs: { text: string; flag: string }[]; labs_waiting_review: number;
  open_care: { text: string; kind: string; status: string; overdue: boolean }[];
  last_visit: { when: string; diagnosis: string[]; medicines: string[]; number: string | null } | null;
}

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
    <Card title={t("brief.title")}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted"><StateBadge state="draft" /><span>{t("brief.note", { days: b.window_days })}</span></div>
      {b.attention.length > 0 ? (
        <ul className="mb-4 space-y-1" aria-label={t("brief.attention")}>{b.attention.map((a) => <li key={a} className="rounded-lg bg-draft-bg px-3 py-1.5 text-sm text-draft">{a}</li>)}</ul>
      ) : <p className="mb-4 rounded-lg bg-ok-bg px-3 py-1.5 text-sm">{t("brief.nothing")}</p>}
      <div className="grid gap-4 text-sm md:grid-cols-2">
        <section><h3 className="mb-1 font-semibold">{t("brief.adherence")}</h3>
          {b.medicines.length === 0 ? <p className="text-muted">{t("common.none")}</p> : <ul className="space-y-1">{b.medicines.map((m) => <li key={m.text} className="flex justify-between gap-2"><span>{m.text}</span><span className="whitespace-nowrap">{m.low && <Badge tone="draft">{t("brief.low")}</Badge>} {pct(m.adherence)} <span className="text-xs text-muted">({m.taken}/{m.expected_doses})</span></span></li>)}</ul>}
        </section>
        <section><h3 className="mb-1 font-semibold">{t("brief.vitals")}</h3>
          {b.vitals.length === 0 ? <p className="text-muted">{t("common.none")}</p> : <ul className="space-y-1">{b.vitals.map((v) => <li key={v.type} className="flex justify-between gap-2"><span className="capitalize">{v.type.replace("_", " ")}</span><span>{v.last} {v.flag !== "normal" && <Badge tone="danger">{v.flag}</Badge>} <span className="text-xs text-muted">{t("brief.readings", { n: v.readings, bad: v.abnormal })}</span></span></li>)}</ul>}
        </section>
        <section><h3 className="mb-1 font-semibold">{t("brief.labs")}</h3>
          {b.labs.length === 0 ? <p className="text-muted">{t("brief.no_labs")}</p> : <ul className="space-y-1">{b.labs.slice(0, 6).map((l) => <li key={l.text}>{l.text} {l.flag !== "normal" && <Badge tone="draft">{l.flag}</Badge>}</li>)}</ul>}
          {b.labs_waiting_review > 0 && <p className="mt-1 text-draft">{t("brief.waiting", { n: b.labs_waiting_review })}</p>}
        </section>
        <section><h3 className="mb-1 font-semibold">{t("brief.last_visit")}</h3>
          {b.last_visit ? <p>{new Date(b.last_visit.when).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}{b.last_visit.diagnosis.length ? `: ${b.last_visit.diagnosis.join(", ")}` : ""}{b.last_visit.medicines.length ? `. ${b.last_visit.medicines.join(", ")}` : ""}</p> : <p className="text-muted">{t("brief.first_visit")}</p>}
          {b.open_care.length > 0 && <ul className="mt-2 space-y-1">{b.open_care.map((c) => <li key={c.text + c.kind}>{c.text} {c.overdue ? <Badge tone="danger">{t("brief.overdue")}</Badge> : <Badge>{t(`brief.care.${c.status}`)}</Badge>}</li>)}</ul>}
        </section>
      </div>
    </Card>
  );
}
