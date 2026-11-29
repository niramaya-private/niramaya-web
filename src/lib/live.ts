"use client";
import { useEffect, useRef } from "react";
import type { LiveEvent } from "./types";

/**
 * One socket serves the whole shell (see NotificationFeedProvider). Screens that want to react to it subscribe here, so no
 * screen opens its own socket or polls. `resync` is sent after a reconnect that may have missed frames: refetch what you show.
 */
type Handler = (e: LiveEvent) => void;
const handlers = new Set<Handler>();

export const liveBus = {
  on(h: Handler) { handlers.add(h); return () => { handlers.delete(h); }; },
  emit(e: LiveEvent) { handlers.forEach((h) => h(e)); },
};

export function useLiveEvents(handler: Handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => liveBus.on((e) => ref.current(e)), []);
}

/** Run `fn` at most once per `ms` after a burst of events, so a flurry of frames becomes one refetch. */
export function useCoalesced(fn: () => void, ms = 200) {
  const ref = useRef(fn);
  ref.current = fn;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return () => {
    if (timer.current) return;
    timer.current = setTimeout(() => { timer.current = null; ref.current(); }, ms);
  };
}
