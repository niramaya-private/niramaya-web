"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { LiveFeed } from "@/lib/ws";
import type { LiveEvent } from "@/lib/types";

/** The events worth a bell: what the desk and the consult room did. */
const SHOWN = ["qr_scan", "consult_trigger", "document_captured", "consult_started", "prescription_signed"];

interface FeedValue {
  events: LiveEvent[];
  unread: number;
  markSeen: () => void;
}

const FeedContext = createContext<FeedValue | null>(null);

/** One live socket for the whole shell, shared by every bell (the rail, the phone top bar). */
export function NotificationFeedProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    const feed = new LiveFeed((e) => { if (SHOWN.includes(e.type)) setEvents((p) => [e, ...p].slice(0, 30)); }, () => undefined);
    feed.start();
    return () => feed.stop();
  }, []);

  const markSeen = useCallback(() => setSeen(events.length), [events.length]);
  const value = useMemo(() => ({ events, unread: Math.max(0, events.length - seen), markSeen }), [events, seen, markSeen]);
  return <FeedContext.Provider value={value}>{children}</FeedContext.Provider>;
}

export function useNotificationFeed(): FeedValue {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error("useNotificationFeed needs NotificationFeedProvider");
  return ctx;
}
