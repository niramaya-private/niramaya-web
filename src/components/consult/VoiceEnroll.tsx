"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, uploadRaw } from "@/lib/api";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Modal } from "@/components/app/primitives";

interface Status { enrolled: boolean; enrolled_at: string | null; model_available: boolean; min_seconds: number }
const SECONDS = 10;

/** One time voice enrolment: the doctor reads a few sentences, the server turns the voice into numbers (not audio), and from then on the
 *  consult tells the doctor from the patient by sound. Consent is stated in the dialog and can be withdrawn here. */
export function VoiceChip({ disabled }: { disabled: boolean }) {
  const { t, err } = useT();
  const [st, setSt] = useState<Status | null>(null);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<{ r: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setInterval> } | null>(null);

  const load = useCallback(() => { api<Status>("/api/consults/voice/status").then((r) => setSt(r.data)).catch(() => setSt(null)); }, []);
  useEffect(() => { load(); }, [load]);
  const cleanup = () => { if (rec.current) { clearInterval(rec.current.timer); rec.current.stream.getTracks().forEach((x) => x.stop()); rec.current = null; } };
  useEffect(() => cleanup, []);

  const record = async () => {
    setError(null);
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setError(t("lc.pill.denied")); return; }
    const r = new MediaRecorder(stream);
    const parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      cleanup(); setLeft(null); setBusy(true);
      try { await uploadRaw(`/api/consults/voice/enroll?consent=true`, new Blob(parts, { type: r.mimeType || "audio/webm" })); load(); setOpen(false); }
      catch (x) { setError(x instanceof ApiError ? err(x) : t("error.generic")); }
      finally { setBusy(false); }
    };
    let n = SECONDS;
    setLeft(n);
    const timer = setInterval(() => { n -= 1; setLeft(n); if (n <= 0 && r.state !== "inactive") r.stop(); }, 1000);
    rec.current = { r, stream, timer };
    r.start();
  };
  const remove = async () => { setBusy(true); try { await api("/api/consults/voice", { method: "DELETE" }); load(); } catch (x) { setError(err(x)); } finally { setBusy(false); } };

  if (!st || !st.model_available) return null;
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} title={disabled ? t("lc.voice.pause_first") : undefined}
        className="inline-flex items-center gap-4 rounded-pill border-panel border-rule px-10 py-2 font-num text-micro uppercase tracking-micro text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink disabled:opacity-[.5]">
        <Icon name={st.enrolled ? "check" : "mic"} size={10} />{st.enrolled ? t("lc.voice.enrolled") : t("lc.voice.enroll")}
      </button>
      <Modal open={open} onClose={() => { cleanup(); setLeft(null); setOpen(false); }} title={t("lc.voice.title")} description={t("lc.voice.consent")}
        footer={<div className="flex items-center justify-between gap-10">
          {st.enrolled ? <Button variant="ghost" disabled={busy || left !== null} onClick={remove}>{t("lc.voice.delete")}</Button> : <span />}
          <Button disabled={busy || left !== null} onClick={record}><Icon name="mic" size={14} />{left !== null ? t("lc.voice.recording", { n: left }) : busy ? t("lc.sending") : st.enrolled ? t("lc.voice.redo") : t("lc.voice.record")}</Button></div>}>
        <p className="m-0 rounded-notice border-hair border-rule bg-ink-wash p-14 font-sans text-body-s leading-[1.6]">{t("lc.voice.script")}</p>
        {error && <p role="alert" className="m-0 mt-12 font-sans text-caption font-semibold text-alert">{error}</p>}
      </Modal>
    </>
  );
}
