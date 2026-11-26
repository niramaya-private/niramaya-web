"use client";
import type { RiskFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Modal } from "@/components/app/primitives";
import { FlagNote } from "./FlagChip";

/** Shown when Confirm and send meets a Stop that has no reason yet. Each reason is saved as it is written; then the send goes on. */
export function ReviewModal({ open, onClose, flags, open_, busy, onReason, onSend }: {
  open: boolean; onClose: () => void; flags: RiskFlag[]; open_: string[]; busy: boolean; onReason: (key: string, reason: string) => void; onSend: () => void;
}) {
  const { t } = useT();
  const list = flags.filter((f) => open_.includes(f.key));
  const waiting = list.filter((f) => f.override && !f.override.resolved).length;
  const missing = list.length - waiting;
  return (
    <Modal open={open} onClose={onClose} title={t("lc.review_title")} description={t("lc.review_sub")}
      footer={<div className="flex items-center justify-end gap-10">
        <Button variant="ghost" onClick={onClose}>{t("lc.cancel")}</Button>
        <Button disabled={busy || list.length > 0} onClick={onSend}>{t("lc.confirm_send")}</Button></div>}>
      <div className="flex flex-col gap-18">
        {list.map((f) => <FlagNote key={f.key} flag={f} busy={busy} onReason={onReason} />)}
        {list.length === 0 && <p className="m-0 font-sans text-body-s">{t("lc.review_clear")}</p>}
        {missing === 0 && waiting > 0 && <p className="m-0 font-sans text-caption text-dim-2">{t("lc.review_waiting")}</p>}
      </div>
    </Modal>
  );
}
