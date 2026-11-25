"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { LiveFeed } from "@/lib/ws";
import type { LiveEvent } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { EmptyState, SectionLabel, useScrollLock } from "@/components/app/primitives";

const SHOWN = ["qr_scan", "consult_trigger", "document_captured", "consult_started", "prescription_signed"];

/** The doctor's live feed, filtered to what is worth a bell. Fed by the same socket protocol as the desk. */
export function useNotificationFeed() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    const feed = new LiveFeed((e) => { if (SHOWN.includes(e.type)) setEvents((p) => [e, ...p].slice(0, 30)); }, () => undefined);
    feed.start();
    return () => feed.stop();
  }, []);
  useEffect(() => { if (open) setSeen(events.length); }, [open, events.length]);

  const toggle = useCallback(() => setOpen((v) => !v), []);
  const close = useCallback(() => setOpen(false), []);
  return { events, open, toggle, close, unread: Math.max(0, events.length - seen) };
}

/** The round bell that sits beside the wordmark. */
export function BellButton({ unread, onClick, className }: { unread: number; onClick: () => void; className?: string }) {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={t("notif.title")}
      title={`${t("notif.title")} (n)`}
      className={cn(
        "relative grid h-44 w-44 flex-none place-items-center rounded-pill border-panel bg-transparent text-bg",
        "border-[color:var(--on-ink-hair)] transition-colors duration-hover ease-out hover:bg-[color:var(--on-ink-hair)]",
        className
      )}
    >
      <Icon name="bell" size={16} />
      {unread > 0 ? (
        <span className="absolute -right-2 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-pill bg-bucket-guiltfree px-4 font-num text-[10px] font-medium leading-none text-ink">
          {unread}
        </span>
      ) : null}
    </button>
  );
}

/** The drawer. It slides in from the right on the house drawer curve, and Escape or the scrim closes it. */
export function NotificationsDrawer({ events, open, onClose }: { events: LiveEvent[]; open: boolean; onClose: () => void }) {
  const { t } = useT();
  useScrollLock(open);
  const panel = useRef<HTMLElement>(null);
  // A closed drawer is only translated off screen: `inert` keeps its links out of the tab order.
  // React 18 does not know the attribute, so it is set on the node.
  useEffect(() => {
    if (open) panel.current?.removeAttribute("inert");
    else panel.current?.setAttribute("inert", "");
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={cn("fixed inset-0 z-40 bg-ink transition-opacity duration-drawer ease-drawer", open ? "opacity-[.34]" : "pointer-events-none opacity-0")}
      />
      <aside
        ref={panel}
        role="dialog"
        aria-modal={open || undefined}
        aria-label={t("notif.title")}
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col border-l-panel border-ink bg-bg",
          "transition-[transform,visibility] duration-drawer ease-drawer motion-reduce:transition-none",
          open ? "visible translate-x-0" : "invisible translate-x-full"
        )}
      >
        <div className="flex items-center justify-between gap-14 border-b border-rule px-22 py-18">
          <h2 className="m-0 font-disp text-h3 leading-none tracking-disp">{t("notif.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="grid h-32 w-32 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
          >
            <Icon name="close" size={15} title={t("notif.close")} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-22 py-18">
          {events.length === 0 ? (
            <EmptyState title={t("notif.empty")} />
          ) : (
            <ul className="m-0 list-none p-0">
              {events.map((e) => {
                const d = e.data as { patient_id?: string; name?: string; number?: string };
                return (
                  <li key={e.seq} className="border-b border-rule py-14 last:border-b-0">
                    <p className="m-0 text-body-s font-semibold">{t(`desk.event.${e.type}`, { name: d.name ?? "?", number: d.number ?? "" })}</p>
                    <p className="mt-4 flex items-center justify-between gap-12">
                      <SectionLabel className="font-num">{new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</SectionLabel>
                      {d.patient_id ? (
                        <Link href={`/patients/${d.patient_id}`} onClick={onClose} className="rounded-xs text-caption text-ink underline underline-offset-[3px]">
                          {t("desk.open_chart")}
                        </Link>
                      ) : null}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
