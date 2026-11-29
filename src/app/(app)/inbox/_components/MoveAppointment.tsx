"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Textarea } from "@/components/shadcn/textarea";
import { Field } from "@/components/app/form";
import { FilterChip, Helper, Modal, Notice } from "@/components/app/primitives";

const DAYS = 7;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The doctor moves a visit to another free time. The API checks the slot and tells the patient; this only picks it. */
export function MoveAppointment({ id, open, onClose, onMoved }: { id: string; open: boolean; onClose: () => void; onMoved: () => void }) {
  const { t, err, lang } = useT();
  const { user } = useAuth();
  const days = Array.from({ length: DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d; });
  const [day, setDay] = useState(iso(days[0]));
  const [slots, setSlots] = useState<{ starts_at: string }[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    let live = true;
    setSlots(null); setPick(null);
    api<{ starts_at: string }[]>(`/api/doctors/${user.id}/slots?date=${day}`).then((r) => { if (live) setSlots(r.data); }).catch((x) => { if (live) { setSlots([]); setError(err(x)); } });
    return () => { live = false; };
  }, [open, user, day, err]);

  async function go() {
    if (!pick) return;
    setBusy(true); setError(null);
    try { await api(`/api/appointments/${id}/move`, { body: { starts_at: pick, note: note.trim() || undefined } }); onMoved(); onClose(); }
    catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("care.appt.move_title")} className="max-w-narrow"
      footer={<><Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button><Button disabled={!pick || busy} onClick={() => void go()}>{t("care.appt.move_go")}</Button></>}>
      <div className="flex flex-col gap-16">
        <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("care.appt.move_day")}>
          {days.map((d) => <li key={iso(d)}><FilterChip active={day === iso(d)} onClick={() => setDay(iso(d))}>{d.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "short" })}</FilterChip></li>)}
        </ul>
        {slots === null ? <Helper>{t("common.loading")}</Helper> : slots.length === 0 ? <Helper>{t("care.appt.move_none")}</Helper> : (
          <ul className="m-0 flex list-none flex-wrap gap-8 p-0">
            {slots.map((s) => <li key={s.starts_at}><FilterChip active={pick === s.starts_at} onClick={() => setPick(s.starts_at)}>{new Date(s.starts_at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" })}</FilterChip></li>)}
          </ul>)}
        <Field id="move-note" label={t("care.appt.move_note")}><Textarea id="move-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {error && <Notice title={error} />}
      </div>
    </Modal>
  );
}
