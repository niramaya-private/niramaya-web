"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type CareTask } from "@/lib/care";
import { useT } from "@/i18n";
import { Button, EmptyState, ErrorNote } from "@/components/ui";
import { FilterChip, Notice } from "@/components/app/primitives";
import { ListSkeleton, ReadingLine, TaskModal, TaskStateBadge, useWhen } from "@/components/care/parts";
import type { DoctorPatient } from "@/lib/types";

const STATES = ["all", "open", "overdue", "done", "cancelled"] as const;

export function Tasks() {
  const { t, err } = useT();
  const when = useWhen();
  const asked = useSearchParams().get("state") ?? "";  // the desk tile opens the list narrowed to what it counted
  const [state, setState] = useState<(typeof STATES)[number]>((STATES as readonly string[]).includes(asked) ? (asked as (typeof STATES)[number]) : "all");
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const { data, error, reload } = useLoad<CareTask[]>(`/api/doctor/tasks?state=${state}`, ["task.update"]);
  const roster = useLoad<{ patient_id: string; name: string | null; access: { active: boolean } }[]>(creating ? "/api/doctor/roster" : null);
  const patients = (roster.data ?? []).filter((r) => r.access.active).map((r) => ({ id: r.patient_id, name: r.name }));

  async function cancel(task: CareTask) {
    setActionError(null);
    try { await api(`/api/patients/${task.patient?.id}/tasks/${task.id}/cancel`, { method: "POST" }); refreshBadges(); await reload(); }
    catch (x) { setActionError(err(x)); }
  }
  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-center justify-between gap-12">
        <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("care.tab.tasks")}>
          {STATES.map((s) => <li key={s}><FilterChip active={state === s} onClick={() => setState(s)}>{s === "all" ? t("care.all") : t(`care.task.state.${s}`)}</FilterChip></li>)}
        </ul>
        <Button variant="ghost" onClick={() => setCreating(true)}>{t("care.task.new")}</Button>
      </div>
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
                  <span className="block truncate font-sans text-caption text-dim-2">
                    {k.patient ? <Link href={`/patients/${k.patient.id}`} className="text-dim-2 underline underline-offset-4">{k.patient.name ?? "?"}</Link> : null} · {t("care.task.due_at", { at: when(k.due_at) })}
                  </span>
                </span>
                <span className="flex flex-none items-center gap-8">
                  <TaskStateBadge task={k} />
                  {(k.state === "open" || k.state === "overdue") && <Button size="xs" variant="ghost" onClick={() => cancel(k)}>{t("care.task.cancel")}</Button>}
                </span>
              </div>
              {k.instructions && <p className="m-0 whitespace-pre-wrap break-words font-sans text-caption text-dim-2">{k.instructions}</p>}
              {k.state === "done" && (
                <div className="flex flex-wrap items-center gap-12 border-t-hair border-rule pt-8">
                  {k.reading ? <ReadingLine reading={k.reading} /> : k.measure_type ? <span className="font-sans text-body-s text-dim-2">{t("care.measure." + k.measure_type)}: {t("chart.state.unknown")}</span> : null}
                  {k.completion_note && <span className="min-w-0 break-words font-sans text-body-s text-ink">{k.completion_note}</span>}
                  {k.completed_at && <span className="font-sans text-caption text-dim-2">{when(k.completed_at)}</span>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <TaskModal open={creating} onClose={() => setCreating(false)} patients={patients as Pick<DoctorPatient, "id" | "name">[]} onCreated={() => void reload()} />
    </div>
  );
}
