"use client";
import { useT } from "@/i18n";
import type { Referral, ReferralStatus } from "@/lib/care";
import { Badge } from "@/components/ui";

const TONE: Record<ReferralStatus, "neutral" | "draft" | "check" | "confirmed" | "unknown"> = {
  sent: "draft", patient_accepted: "check", doctor_accepted: "confirmed", completed: "confirmed", declined: "unknown", revoked: "unknown", expired: "unknown",
};

/** One chip for every state of a referral. Waiting states are dashed, finished ones solid, ended ones quiet. */
export function RefStatus({ status }: { status: ReferralStatus }) {
  const { t } = useT();
  return <Badge tone={TONE[status]}>{t(`care.ref.status.${status}`)}</Badge>;
}

export function UrgencyChip({ urgency }: { urgency: Referral["urgency"] }) {
  const { t } = useT();
  return <Badge tone={urgency === "urgent" ? "check" : "neutral"}>{t(`care.ref.urgency.${urgency}`)}</Badge>;
}

export const toName = (r: Referral) => r.to.name;
