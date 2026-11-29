"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useLoad, type Brief, type Checkin } from "@/lib/care";
import { useT } from "@/i18n";
import { Badge, Button, EmptyState, ErrorNote, SourceChip, StateBadge } from "@/components/ui";
import { Textarea } from "@/components/shadcn/textarea";
import { Notice, Panel } from "@/components/app/primitives";
import { Fact, ListSkeleton, useWhen } from "@/components/care/parts";

/** What the patient filled in before a visit, and the Draft brief made from it. The brief is a draft until the doctor confirms it. */
export function CheckinTab({ patientId }: { patientId: string }) {
  const { t } = useT();
  const { data, error, reload } = useLoad<Checkin[]>(`/api/patients/${patientId}/checkins`, ["checkin.new"]);
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <ListSkeleton />;
  if (data.length === 0) return <EmptyState message={t("care.checkin.empty")} />;
  return <div className="flex flex-col gap-24">{data.map((c) => <CheckinCard key={c.id} c={c} patientId={patientId} />)}</div>;
}

function CheckinCard({ c, patientId }: { c: Checkin; patientId: string }) {
  const { t, err } = useT();
  const when = useWhen();
  const a = c.answers;
  const [brief, setBrief] = useState<Brief | null>(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/patients/${patientId}/checkins/${c.id}/brief`;

  async function run(fn: () => Promise<Brief>) {
    setBusy(true); setError(null);
    try { const b = await fn(); setBrief(b); setEditing(false); } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const generate = () => run(async () => (await api<Brief>(base)).data);
  const regenerate = () => run(async () => (await api<Brief>(`${base}/regenerate`, { method: "POST" })).data);
  const confirm = () => run(async () => (await api<Brief>(`${base}/confirm`, { body: editing && text.trim() ? { edited_text: text.trim() } : {} })).data);
  const startEdit = () => { setText(brief?.edited_text ?? brief?.sections.flatMap((s) => [s.heading, ...s.bullets.map((b) => `- ${b.text}`)]).join("\n") ?? ""); setEditing(true); };

  return (
    <Panel>
      <div className="mb-16 flex flex-wrap items-center justify-between gap-12">
        <h2 className="m-0 font-disp text-h4 text-ink">{c.starts_at ? when(c.starts_at) : when(c.created_at)}</h2>
        <Badge tone={c.status === "reviewed" ? "confirmed" : "draft"}>{t(`care.checkin.status.${c.status}`)}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-16">
        <Fact label={t("care.checkin.symptoms")}>{a.symptoms?.length ? a.symptoms.map((s) => `${s.name}${s.severity ? ` (${t(`care.checkin.sev.${s.severity}`)})` : ""}`).join(", ") : "–"}</Fact>
        <Fact label={t("care.checkin.duration")}>{a.duration_text || "–"}</Fact>
        <Fact label={t("care.checkin.changed")}>{a.what_changed || "–"}</Fact>
        <Fact label={t("care.checkin.questions")}>{a.questions?.length ? a.questions.join(" / ") : "–"}</Fact>
        <Fact label={t("care.checkin.medicines")}>{a.medicines_taken?.length ? a.medicines_taken.map((m) => `${m.name}: ${m.taken ? t("care.checkin.taken") : t("care.checkin.not_taken")}${m.note ? ` (${m.note})` : ""}`).join(", ") : "–"}</Fact>
      </div>

      <div className="mt-24 flex flex-col gap-16 border-t-hair border-rule pt-16">
        <div className="flex flex-wrap items-center justify-between gap-12">
          <div className="flex items-center gap-8">
            <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("care.brief.title")}</h3>
            {brief && <StateBadge state={brief.status} />}
          </div>
          <div className="flex flex-wrap gap-8">
            {!brief && <Button size="xs" disabled={busy} onClick={generate}>{t("care.brief.generate")}</Button>}
            {brief?.status === "draft" && !editing && <>
              <Button size="xs" variant="ghost" disabled={busy} onClick={startEdit}>{t("care.edit")}</Button>
              <Button size="xs" variant="ghost" disabled={busy} onClick={regenerate}>{t("care.brief.regenerate")}</Button>
              <Button size="xs" disabled={busy} onClick={confirm}>{t("chart.confirm")}</Button>
            </>}
          </div>
        </div>
        {error && <Notice title={error} />}
        {brief && !editing && (brief.edited_text ? <p className="m-0 whitespace-pre-wrap break-words font-sans text-body-s text-ink">{brief.edited_text}</p> : brief.sections.length === 0 ? <p className="m-0 font-sans text-body-s text-dim-2">{t("care.brief.empty")}</p> : (
          <div className="flex flex-col gap-16">
            {brief.sections.map((s, i) => (
              <section key={i}>
                <h4 className="m-0 mb-8 font-sans text-body-s font-semibold text-ink">{s.heading}</h4>
                <ul className="m-0 flex list-none flex-col gap-8 p-0">
                  {s.bullets.map((b, j) => (
                    <li key={j} className="flex flex-wrap items-start justify-between gap-12 font-sans text-body-s text-ink">
                      <span className="min-w-0 flex-1 break-words">{b.text}</span>
                      <SourceChip label={`${t(`care.brief.src.${b.cite.source}`)}: ${b.cite.label}`} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ))}
        {editing && (
          <div className="flex flex-col gap-12">
            <Textarea aria-label={t("care.brief.title")} rows={10} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex gap-12">
              <Button size="xs" disabled={busy || !text.trim()} onClick={confirm}>{t("chart.confirm")}</Button>
              <Button size="xs" variant="ghost" onClick={() => setEditing(false)}>{t("common.cancel")}</Button>
            </div>
          </div>
        )}
        {brief?.status === "confirmed" && brief.confirmed_at && <p className="m-0 font-sans text-caption text-dim-2">{t("care.brief.confirmed_at", { at: when(brief.confirmed_at) })}</p>}
      </div>
    </Panel>
  );
}
