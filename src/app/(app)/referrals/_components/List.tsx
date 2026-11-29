"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLoad, type Referral, type ReferralStatus } from "@/lib/care";
import { useT } from "@/i18n";
import { fmtDate } from "@/lib/format";
import { EmptyState, ErrorNote } from "@/components/ui";
import { FilterChip } from "@/components/app/primitives";
import { ListSkeleton, ROW_BUTTON } from "@/components/care/parts";
import { RefStatus, UrgencyChip } from "./parts";

const SENT: (ReferralStatus | "all")[] = ["all", "sent", "patient_accepted", "doctor_accepted", "completed", "declined", "revoked", "expired"];
const INBOX: (ReferralStatus | "all")[] = ["all", "patient_accepted", "doctor_accepted", "completed", "declined", "revoked", "expired"];

export function ReferralList({ box }: { box: "sent" | "inbox" }) {
  const { t, lang } = useT();
  const asked = useSearchParams().get("status") ?? "";  // the desk tile opens the inbox narrowed to referrals waiting for this doctor
  const [status, setStatus] = useState<ReferralStatus | "all">((box === "sent" ? SENT : INBOX).includes(asked as ReferralStatus) ? (asked as ReferralStatus) : "all");
  const { data, error, reload } = useLoad<Referral[]>(`/api/referrals/${box}${status === "all" ? "" : `?status=${status}`}`);
  return (
    <div className="flex flex-col gap-16">
      <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t(`care.ref.tab.${box}`)}>
        {(box === "sent" ? SENT : INBOX).map((s) => <li key={s}><FilterChip active={status === s} onClick={() => setStatus(s)}>{s === "all" ? t("care.all") : t(`care.ref.status.${s}`)}</FilterChip></li>)}
      </ul>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <ListSkeleton />}
      {data && data.length === 0 && <EmptyState message={t(`care.ref.empty.${box}`)} />}
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-12 p-0">
          {data.map((r) => (
            <li key={r.id}>
              <Link href={`/referrals/${r.id}`} className={`${ROW_BUTTON} no-underline`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-sans text-body-s font-semibold text-ink">{r.patient?.name ?? t("chart.state.unknown")}</span>
                  <span className="block truncate font-sans text-caption text-dim-2">
                    {box === "sent" ? t("care.ref.to", { name: r.to.name }) : t("care.ref.from", { name: r.from_doctor.name })} · {r.reason} · {fmtDate(r.created_at, lang, { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </span>
                <span className="flex flex-none items-center gap-8"><UrgencyChip urgency={r.urgency} /><RefStatus status={r.status} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
