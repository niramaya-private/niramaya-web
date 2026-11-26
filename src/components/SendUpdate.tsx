"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import type { PatientMessage } from "@/lib/types";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { Field, Select } from "@/components/app/form";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Modal, Notice } from "@/components/app/primitives";

/** Push a note, a reminder or a follow up to the patient's app. Needs an active write grant: the API says so if not. */
export function SendUpdateModal({ patientId, patientName, open, onClose, onSent, triggerRef }: {
  patientId: string; patientName: string | null; open: boolean; onClose: () => void; onSent?: (m: PatientMessage) => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
}) {
  const { t, err } = useT();
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<PatientMessage["kind"]>("note");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (open) { setError(null); } }, [open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await api<PatientMessage>(`/api/patients/${patientId}/messages`, { body: { title: title.trim(), body: body.trim(), kind } });
      showToast(t("update.sent", { name: patientName ?? "" }), "success");
      setTitle(""); setBody(""); setKind("note");
      onSent?.(data); onClose();
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} triggerRef={triggerRef} title={t("update.title", { name: patientName ?? "" })} description={t("update.note")}
      footer={<>
        <Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
        <Button type="submit" form="send-update-form" disabled={busy || !title.trim() || !body.trim()}>{busy ? t("update.sending") : t("update.send")}</Button>
      </>}>
      <form id="send-update-form" onSubmit={send} className="flex flex-col gap-16">
        <Field id="upd-kind" label={t("update.kind")}>
          <Select id="upd-kind" value={kind} onChange={(e) => setKind(e.target.value as PatientMessage["kind"])}>
            <option value="note">{t("update.kind.note")}</option><option value="reminder">{t("update.kind.reminder")}</option><option value="followup">{t("update.kind.followup")}</option>
          </Select>
        </Field>
        <Field id="upd-title" action={<DictateButton onText={(x) => setTitle(appendText(title, x))} />} label={t("update.field_title")}><Input id="upd-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field id="upd-body" action={<DictateButton onText={(x) => setBody(appendText(body, x))} />} label={t("update.field_body")}><Textarea id="upd-body" rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        {error && <Notice title={error} />}
      </form>
    </Modal>
  );
}
