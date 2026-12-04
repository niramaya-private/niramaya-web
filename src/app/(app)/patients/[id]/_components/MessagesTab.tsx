"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { PatientMessage } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge } from "@/components/ui";
import { Helper, Panel, Skeleton } from "@/components/app/primitives";

/** What the doctor has sent to this patient, and whether it was read. */
export function MessagesTab({ patientId, refreshKey }: { patientId: string; refreshKey: number }) {
  const { t, lang } = useT();
  const [msgs, setMsgs] = useState<PatientMessage[] | null>(null);
  useEffect(() => { api<PatientMessage[]>(`/api/patients/${patientId}/messages`).then((r) => setMsgs(r.data)).catch(() => setMsgs([])); }, [patientId, refreshKey]);
  return (
    <Panel>
      {!msgs ? <Skeleton className="h-80 w-full" /> : msgs.length === 0 ? <Helper>{t("messages.empty")}</Helper> : (
        <ul className="m-0 list-none p-0">
          {msgs.map((m) => (
            <li key={m.id} className="border-b border-rule py-12 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-8">
                <span className="font-sans text-body-s font-semibold text-ink">{m.title}</span>
                <span className="flex items-center gap-8"><Badge>{t(`update.kind.${m.kind}`)}</Badge><Badge tone={m.status === "read" ? "confirmed" : m.status === "draft" ? "draft" : "neutral"}>{t(`messages.status.${m.status}`)}</Badge></span>
              </div>
              <p className="m-0 mt-4 whitespace-pre-wrap font-sans text-body-s text-dim-2">{m.body}</p>
              <p className="m-0 mt-4 font-sans text-xs text-dim-2">{timeAgo(m.created_at, lang)}</p>
            </li>))}
        </ul>)}
    </Panel>
  );
}
