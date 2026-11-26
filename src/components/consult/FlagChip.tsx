"use client";
import { useState } from "react";
import type { FlagSeverity, RiskFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";
import { Button } from "@/components/ui";
import { Input } from "@/components/shadcn/input";

const GLYPH: Record<FlagSeverity, IconName> = { stop: "alert", check: "flag", info: "info", not_checked: "unknown" };
const CLS: Record<FlagSeverity, string> = { stop: "sev-stop", check: "sev-check", info: "sev-info", not_checked: "sev-not-checked" };
export const MIN_REASON = 10;

/** One flag as a pill: a glyph and a word as well as the colour, and Not checked is dashed, never green. */
export function FlagChip({ flag, onClick, compact }: { flag: Pick<RiskFlag, "severity" | "title">; onClick?: () => void; compact?: boolean }) {
  const { t } = useT();
  const Tag = onClick ? "button" : "span";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} title={flag.title}
      className={cn("inline-flex max-w-full items-center gap-6 rounded-pill border-panel px-12 py-4 text-left font-sans text-caption font-semibold text-ink", CLS[flag.severity], onClick && "cursor-pointer")}>
      <Icon name={GLYPH[flag.severity]} size={12} />
      <span className="font-num text-micro uppercase tracking-micro">{t(`lc.sev.${flag.severity}`)}</span>
      {!compact && <span className="min-w-0 truncate font-normal">{flag.title}</span>}
    </Tag>
  );
}

/** A reason box for one flag: at least 10 characters, as the procedure rules already ask. */
export function ReasonForm({ flag, busy, onSubmit, autoFocus }: { flag: RiskFlag; busy?: boolean; onSubmit: (reason: string) => void; autoFocus?: boolean }) {
  const { t } = useT();
  const [v, setV] = useState("");
  const ok = v.trim().length >= MIN_REASON;
  return (
    <form className="mt-8 flex flex-wrap items-center gap-8" onSubmit={(e) => { e.preventDefault(); if (ok) onSubmit(v.trim()); }}>
      <Input aria-label={t("lc.reason")} autoFocus={autoFocus} className="min-w-0 flex-1 basis-[12rem] py-8 text-body-s" value={v} onChange={(e) => setV(e.target.value)} placeholder={t("lc.reason_ph", { n: MIN_REASON })} />
      <Button type="submit" variant="ghost" disabled={!ok || busy}>{t("lc.reason_record")}</Button>
    </form>
  );
}

/** The flag with its why, and the way to give a reason when it is a Stop. Used beside a prescription line and in the review list. */
export function FlagNote({ flag, busy, onReason }: { flag: RiskFlag; busy?: boolean; onReason?: (key: string, reason: string) => void }) {
  const { t } = useT();
  const ov = flag.override;
  return (
    <div className="flex flex-col gap-4">
      <FlagChip flag={flag} />
      <p className="m-0 pl-4 font-sans text-caption text-dim-2">{flag.why}</p>
      {flag.requires_reason && ov && (
        <p className="m-0 pl-4 font-sans text-caption text-ink">
          {ov.resolved ? t("lc.reason_done", { reason: ov.reason }) : t("lc.second_review", { reason: ov.reason })}
        </p>)}
      {flag.requires_reason && !ov && onReason && <ReasonForm flag={flag} busy={busy} onSubmit={(r) => onReason(flag.key, r)} />}
    </div>
  );
}
