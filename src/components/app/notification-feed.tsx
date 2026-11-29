"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { AppNotification, Badges } from "@/lib/care";
import { liveBus } from "@/lib/live";
import { LiveFeed } from "@/lib/ws";
import type { LiveEvent } from "@/lib/types";

/** The desk events worth a bell: what the desk and the consult room did. */
const SHOWN = ["qr_scan", "consult_trigger", "document_captured", "consult_started", "prescription_signed"];

interface FeedValue {
  events: LiveEvent[];
  notifications: AppNotification[];
  unread: number;
  markSeen: () => void;
}

const FeedContext = createContext<FeedValue | null>(null);

/**
 * One live socket for the whole shell, shared by every bell and every screen. Desk events and system notifications
 * fill the bell; message and badge frames go to the live bus and to `onBadges` (the rail count). Conversations are not here.
 */
export function NotificationFeedProvider({ children, onBadges }: { children: React.ReactNode; onBadges?: (b: Badges) => void }) {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    let wasDown = false;
    const load = () => api<AppNotification[]>("/api/me/notifications?limit=30").then((r) => setNotifications(r.data)).catch(() => undefined);
    load();
    const feed = new LiveFeed(
      (e) => {
        if (SHOWN.includes(e.type)) setEvents((p) => [e, ...p].slice(0, 30));
        if (e.type === "notification.new") setNotifications((p) => [e.data as unknown as AppNotification, ...p.filter((n) => n.id !== (e.data as { id?: string }).id)].slice(0, 30));
        if (e.type === "badge.update") onBadges?.(e.data as unknown as Badges);
        if (e.type === "hello" && (e.data as { resync?: boolean }).resync) { load(); liveBus.emit({ ...e, type: "resync" }); }
        liveBus.emit(e);
      },
      (s) => {
        if (s === "reconnecting") wasDown = true;
        // Back after a gap: the replay covers short ones, but refetch so a long gap cannot leave the screen stale.
        if (s === "open" && wasDown) { wasDown = false; load(); liveBus.emit({ seq: 0, type: "resync", data: {}, ts: new Date().toISOString() }); }
      },
    );
    feed.start();
    return () => feed.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markSeen = useCallback(() => {
    setSeen(events.length);
    if (notifications.some((n) => n.unread)) {
      setNotifications((p) => p.map((n) => ({ ...n, unread: false })));
      api("/api/me/notifications/read-all", { method: "POST" }).catch(() => undefined);
    }
  }, [events.length, notifications]);
  const unread = Math.max(0, events.length - seen) + notifications.filter((n) => n.unread).length;
  const value = useMemo(() => ({ events, notifications, unread, markSeen }), [events, notifications, unread, markSeen]);
  return <FeedContext.Provider value={value}>{children}</FeedContext.Provider>;
}

export function useNotificationFeed(): FeedValue {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error("useNotificationFeed needs NotificationFeedProvider");
  return ctx;
}
