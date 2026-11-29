"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCoalesced, useLiveEvents } from "@/lib/live";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { refreshBadges, useLoad, type ThreadMessage, type ThreadRow } from "@/lib/care";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import { Button, EmptyState, ErrorNote } from "@/components/ui";
import { Textarea } from "@/components/shadcn/textarea";
import { Notice } from "@/components/app/primitives";
import { ListSkeleton } from "@/components/care/parts";

export function Threads() {
  const { t, lang } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const sel = sp.get("patient");
  const { data, error, reload } = useLoad<ThreadRow[]>("/api/doctor/threads", ["message.new", "message.read"]);
  const pick = (id: string) => { const n = new URLSearchParams(sp.toString()); n.set("patient", id); router.replace(`${path}?${n}`, { scroll: false }); };
  const onlyUnread = sp.get("unread") === "1";  // the desk tile opens only the conversations it counted
  const shown = onlyUnread ? data?.filter((r) => r.unread > 0 || r.patient.id === sel) : data;
  const row = data?.find((r) => r.patient.id === sel) ?? null;
  // A message or a read mark arrived: refresh the list once, however many frames came. The new line is marked for a moment.
  const [fresh, setFresh] = useState<string | null>(null);
  const refetch = useCoalesced(reload, 150);
  useLiveEvents((e) => {
    if (e.type === "message.new" || e.type === "message.read" || e.type === "resync") refetch();
    if (e.type === "message.new") {
      const id = String((e.data as { thread_id?: string }).thread_id ?? "");
      if (id !== sel) { setFresh(id); setTimeout(() => setFresh((f) => (f === id ? null : f)), 4000); }
    }
  });
  return (
    <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-24">
      <div className="flex flex-col gap-12">
        {error && <ErrorNote message={error} onRetry={reload} />}
        {!data && !error && <ListSkeleton />}
        {data && data.length === 0 && <EmptyState message={t("care.thread.empty")} />}
        {shown?.map((r) => (
          <button key={r.patient.id} type="button" onClick={() => pick(r.patient.id)} aria-current={sel === r.patient.id ? "true" : undefined}
            className={cn("flex w-full min-w-0 items-start justify-between gap-12 rounded-lg border-hair px-16 py-12 text-left transition-colors duration-hover ease-out hover:bg-ink-wash", fresh === r.patient.id ? "border-ink" : "border-rule", sel === r.patient.id ? "bg-ink-wash" : "bg-surface")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-sans text-body-s font-semibold text-ink">{r.patient.name ?? "?"}</span>
              <span className="block truncate font-sans text-caption text-dim-2">{!r.consent_active ? t("care.thread.access_ended") : r.last_message ? r.last_message.body : "–"}</span>
              {r.last_message && r.consent_active && <span className="block font-sans text-xs text-dim-2">{timeAgo(r.last_message.created_at, lang)}</span>}
            </span>
            {fresh === r.patient.id && <span role="status" className="sr-only">{t("care.thread.new_message", { name: r.patient.name ?? "" })}</span>}
            {r.unread > 0 && <span className="rounded-pill bg-bucket-guiltfree px-8 py-2 font-num text-micro font-medium text-on-bucket">{r.unread}<span className="sr-only"> {t("care.thread.unread")}</span></span>}
          </button>
        ))}
      </div>
      <div className="min-w-0">
        {sel ? <ThreadView key={sel} patientId={sel} name={row?.patient.name ?? null} onChanged={reload} /> : data && data.length > 0 ? <EmptyState message={t("care.thread.pick")} /> : null}
      </div>
    </div>
  );
}

function ThreadView({ patientId, name, onChanged }: { patientId: string; name: string | null; onChanged: () => void }) {
  const { t, err, lang } = useT();
  const { data, error, reload } = useLoad<ThreadMessage[]>(`/api/doctor/threads/${patientId}`, ["message.new", "message.read"]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const markedFor = useRef<string | null>(null);
  // This conversation is open: a new message appears in place and is marked read at once. A read mark shows "Seen".
  const refetch = useCoalesced(() => { markedFor.current = null; void reload(); }, 100);
  useLiveEvents((e) => {
    const id = String((e.data as { thread_id?: string }).thread_id ?? "");
    if (e.type === "resync" || ((e.type === "message.new" || e.type === "message.read") && id === patientId)) refetch();
  });

  useEffect(() => {
    if (!data || markedFor.current === patientId) return;
    markedFor.current = patientId;
    if (data.some((m) => m.sender === "patient" && !m.read_at)) {
      api(`/api/doctor/threads/${patientId}/read`, { method: "POST" }).then(() => { refreshBadges(); onChanged(); }).catch(() => undefined);
    }
  }, [data, patientId, onChanged]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [data?.length]);
  const lastDoctor = data ? [...data].reverse().find((m) => m.sender === "doctor") : undefined;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setSendError(null);
    try { await api(`/api/doctor/threads/${patientId}/messages`, { body: { body: body.trim() } }); setBody(""); await reload(); onChanged(); }
    catch (x) { setSendError(err(x)); } finally { setBusy(false); }
  }

  return (
    <div className="flex flex-col gap-16 rounded-panel border-hair border-rule bg-surface p-panel">
      <div className="flex items-center justify-between gap-16">
        <h2 className="m-0 min-w-0 truncate font-disp text-h4 text-ink">{name ?? "?"}</h2>
        <Link href={`/patients/${patientId}`} className="font-sans text-caption font-semibold text-ink underline underline-offset-4">{t("care.open_chart")}</Link>
      </div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <ListSkeleton rows={2} />}
      {data && (
        <ul className="m-0 flex max-h-[420px] min-h-[160px] list-none flex-col gap-12 overflow-y-auto p-0" aria-label={name ?? ""}>
          {data.map((m) => (
            <li key={m.id} className={cn("flex max-w-[80%] flex-col gap-4 rounded-lg px-16 py-8", m.sender === "doctor" ? "self-end bg-ink text-bg" : "self-start border-hair border-rule bg-ink-wash text-ink")}>
              <span className="whitespace-pre-wrap break-words font-sans text-body-s">{m.body}</span>
              <span className="font-sans text-xs opacity-70">{t(`care.thread.${m.sender}`)} · {timeAgo(m.created_at, lang)}{m.id === lastDoctor?.id && m.read_at ? ` · ${t("care.thread.seen")}` : ""}</span>
            </li>
          ))}
          <div ref={end} />
        </ul>
      )}
      <form onSubmit={send} className="flex flex-col gap-12">
        <Textarea aria-label={t("care.thread.write")} placeholder={t("care.thread.write")} rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
        {sendError && <Notice title={sendError} />}
        <div className="flex justify-end"><Button type="submit" disabled={busy || !body.trim()}>{t("care.thread.send")}</Button></div>
      </form>
    </div>
  );
}
