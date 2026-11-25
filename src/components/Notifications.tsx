"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LiveFeed } from "@/lib/ws";
import type { LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { EmptyState } from "@/components/ui";

const SHOWN = ["qr_scan", "consult_trigger", "document_captured", "consult_started", "prescription_signed"];

/** Bell with an unread count and a side drawer. Fed by the same live socket as the desk. Press n to open. */
export function Notifications() {
  const { t } = useT();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    const feed = new LiveFeed((e) => { if (SHOWN.includes(e.type)) setEvents((p) => [e, ...p].slice(0, 30)); }, () => undefined);
    feed.start();
    return () => feed.stop();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n") setOpen((v) => !v);
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { if (open) setSeen(events.length); }, [open, events.length]);
  const unread = Math.max(0, events.length - seen);

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={t("notif.title")} className="press relative flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:border-neem-600">
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron px-1 text-[10px] font-semibold text-ink">{unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-0 z-50" onMouseDown={() => setOpen(false)}>
          <aside role="dialog" aria-label={t("notif.title")} onMouseDown={(e) => e.stopPropagation()} className="anim-slide absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-xl font-semibold">{t("notif.title")}</h2>
              <button onClick={() => setOpen(false)} className="text-sm text-muted underline">{t("notif.close")}</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {events.length === 0 ? <EmptyState message={t("notif.empty")} mascot="sleeping" /> : (
                <ul className="space-y-2">
                  {events.map((e) => {
                    const d = e.data as { patient_id?: string; name?: string; number?: string };
                    return (
                      <li key={e.seq} className="rounded-lg border border-line p-3 text-sm">
                        <p className="font-medium">{t(`desk.event.${e.type}`, { name: d.name ?? "?", number: d.number ?? "" })}</p>
                        <p className="mt-0.5 flex items-center justify-between text-xs text-muted"><span className="font-data">{new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          {d.patient_id && <Link href={`/patients/${d.patient_id}`} onClick={() => setOpen(false)} className="font-medium text-neem-700 underline">{t("desk.open_chart")}</Link>}</p>
                      </li>);
                  })}
                </ul>)}
            </div>
          </aside>
        </div>)}
    </>
  );
}
