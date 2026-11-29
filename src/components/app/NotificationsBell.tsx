"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { useNotificationFeed } from "@/components/app/notification-feed";
import { notificationHref, notificationText } from "@/lib/notif";
import { timeAgo } from "@/lib/format";
import { EmptyState, Modal } from "@/components/app/primitives";
import { useShortcut } from "@/components/app/shortcuts";

/**
 * The round bell beside the wordmark. It opens a dialog listing what the desk heard: a QR scan, a consult
 * started, a prescription signed. `n` opens it too.
 */
export function NotificationsBell({ className }: { className?: string }) {
  const { t, lang } = useT();
  const { events, notifications, unread, markSeen } = useNotificationFeed();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const show = () => { markSeen(); setOpen(true); };
  useShortcut("n", () => (open ? setOpen(false) : show()), { description: t("notif.title"), group: t("shortcuts.group.general") });

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={unread > 0 ? t("notif.unread", { n: unread }) : t("notif.none_unread")}
        title={`${t("notif.title")} (n)`}
        className={cn(
          "relative grid h-44 w-44 flex-none place-items-center rounded-pill border-panel border-ink bg-transparent text-ink",
          "transition-colors duration-hover ease-out hover:bg-ink-wash",
          className
        )}
      >
        <Icon name="bell" size={18} />
        {unread > 0 ? (
          <span
            aria-hidden
            className="absolute -right-4 -top-4 min-w-20 rounded-pill border-panel border-bg bg-ink px-4 text-center font-num text-micro leading-[16px] text-bg"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={t("notif.title")} triggerRef={buttonRef} className="max-w-form">
        {events.length === 0 && notifications.length === 0 ? (
          <EmptyState icon="bell" className="py-12" title={t("notif.empty_title")} />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {notifications.map((n) => {
              const href = notificationHref(n);
              return (
                <li key={n.id} className="rounded-md px-12 py-12 transition-colors duration-hover ease-out hover:bg-ink-wash">
                  <p className="m-0 text-body-s font-semibold">{notificationText(n, t, lang)}</p>
                  <p className="m-0 mt-4 flex items-center justify-between gap-12 font-sans text-caption text-dim-2">
                    <span className="font-num">{timeAgo(n.created_at, lang)}</span>
                    {href ? <Link href={href} onClick={() => setOpen(false)} className="rounded-xs text-ink underline underline-offset-4">{t("notif.open")}</Link> : null}
                  </p>
                </li>
              );
            })}
            {events.map((e) => {
              const d = e.data as { patient_id?: string; name?: string; number?: string };
              return (
                <li key={e.seq} className="rounded-md px-12 py-12 transition-colors duration-hover ease-out hover:bg-ink-wash">
                  <p className="m-0 text-body-s font-semibold">{t(`desk.event.${e.type}`, { name: d.name ?? "?", number: d.number ?? "" })}</p>
                  <p className="m-0 mt-4 flex items-center justify-between gap-12 font-sans text-caption text-dim-2">
                    <span className="font-num">{new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    {d.patient_id ? (
                      <Link href={`/patients/${d.patient_id}`} onClick={() => setOpen(false)} className="rounded-xs text-ink underline underline-offset-4">
                        {t("desk.open_chart")}
                      </Link>
                    ) : null}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </>
  );
}
