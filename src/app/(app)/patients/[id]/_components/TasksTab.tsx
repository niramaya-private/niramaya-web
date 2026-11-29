"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type CareTask } from "@/lib/care";
import { useT } from "@/i18n";
import { Button, EmptyState, ErrorNote } from "@/components/ui";
import { Notice } from "@/components/app/primitives";
import { ListSkeleton, ReadingLine, TaskModal, TaskStateBadge, useWhen } from "@/components/care/parts";

/** Follow-up tasks this doctor set for the patient. */
export function TasksTab({ patientId, canWrite }: { patientId: string; canWrite: boolean }) {
  const { t, err } = useT();
  const when = useWhen();
  const { data, error, reload } = useLoad<CareTask[]>(`/api/patients/${patientId}/tasks`, ["task.update"]);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  async function cancel(id: string) {
    setActionError(null);
    try { await api(`/api/patients/${patientId}/tasks/${id}/cancel`, { method: "POST" }); refreshBadges(); await reload(); } catch (x) { setActionError(err(x)); }
  }
  return (
    <div className="flex flex-col gap-16">
      <div className="flex justify-end"><Button variant="ghost" disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => setCreating(true)}>{t("care.task.new")}</Button></div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {actionError && <Notice title={actionError} />}
      {!data && !error && <ListSkeleton />}
      {data && data.length === 0 && <EmptyState message={t("care.task.empty")} />}
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-12 p-0">
          {data.map((k) => (
            <li key={k.id} className="flex flex-col gap-8 rounded-lg border-hair border-rule bg-surface px-16 py-12">
              <div className="flex flex-wrap items-center justify-between gap-12">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-sans text-body-s font-semibold text-ink">{k.title}</span>
                  <span className="block font-sans text-caption text-dim-2">{t("care.task.due_at", { at: when(k.due_at) })}</span>
                </span>
                <span className="flex flex-none items-center gap-8">
                  <TaskStateBadge task={k} />
                  {(k.state === "open" || k.state === "overdue") && <Button size="xs" variant="ghost" disabled={!canWrite} title={canWrite ? undefined : t("chart.read_only")} onClick={() => cancel(k.id)}>{t("care.task.cancel")}</Button>}
                </span>
              </div>
              {k.instructions && <p className="m-0 whitespace-pre-wrap break-words font-sans text-caption text-dim-2">{k.instructions}</p>}
              {k.state === "done" && (
                <div className="flex flex-wrap items-center gap-12 border-t-hair border-rule pt-8">
                  {k.reading ? <ReadingLine reading={k.reading} /> : k.measure_type ? <span className="font-sans text-body-s text-dim-2">{t(`care.measure.${k.measure_type}`)}: {t("chart.state.unknown")}</span> : null}
                  {k.completion_note && <span className="min-w-0 break-words font-sans text-body-s text-ink">{k.completion_note}</span>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <TaskModal open={creating} onClose={() => setCreating(false)} patientId={patientId} onCreated={() => void reload()} />
    </div>
  );
}
