"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useToast } from "@/components/ui/Toast";
import { useT } from "@/i18n";

/** How long Undo is on offer before the real request goes out. */
export const UNDO_WINDOW_MS = 5000;

/**
 * An action with a way back, for an API that has no inverse.
 *
 * Confirming an assistant action cannot always be taken back on the server, so Undo is built by waiting:
 * the card settles at once, a toast offers Undo, and the real request only goes out once that offer has lapsed.
 * Undo is free because nothing was sent.
 *
 * The caller reads `pendingIds` to show what is waiting. An id stays in it until its request has SETTLED.
 * A failed `run` should say so itself.
 *
 * LEAVING COMMITS, IT NEVER CANCELS: an unmount (client navigation) sends
 * everything still waiting, and `pagehide` (reload, closed tab) does too with
 * `keepalive`, so the browser still delivers it.
 */
export interface DelayedAction {
  /** Sends the real request. `keepalive` is true when the page is unloading. */
  run: (keepalive: boolean) => Promise<void>;
  /** The toast line. */
  message: string;
}

interface Scheduled {
  timer: ReturnType<typeof setTimeout>;
  run: DelayedAction["run"];
  fired: boolean;
}

export function useDelayedCommit({ delayMs = UNDO_WINDOW_MS }: { delayMs?: number } = {}) {
  const { showToast } = useToast();
  const { t } = useT();
  const pending = useRef(new Map<string, Scheduled>());
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const sync = useCallback(() => setPendingIds([...pending.current.keys()]), []);

  const fire = useCallback(
    (id: string, keepalive: boolean) => {
      const entry = pending.current.get(id);
      if (!entry || entry.fired) return;
      entry.fired = true;
      clearTimeout(entry.timer);
      void entry
        .run(keepalive)
        .catch(() => undefined)
        .finally(() => {
          pending.current.delete(id);
          sync();
        });
    },
    [sync]
  );

  const schedule = useCallback(
    (id: string, action: DelayedAction) => {
      if (pending.current.has(id)) return;
      const timer = setTimeout(() => fire(id, false), delayMs);
      pending.current.set(id, { timer, run: action.run, fired: false });
      sync();
      showToast(action.message, "success", {
        durationMs: delayMs,
        action: {
          label: t("common.undo"),
          undo: true,
          onClick: () => {
            const entry = pending.current.get(id);
            if (!entry || entry.fired) return;
            clearTimeout(entry.timer);
            pending.current.delete(id);
            sync();
          },
        },
      });
    },
    [delayMs, fire, showToast, sync, t]
  );

  useEffect(() => {
    const map = pending.current;
    const flush = (keepalive: boolean) => {
      for (const id of [...map.keys()]) fire(id, keepalive);
    };
    const onPageHide = () => flush(true);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      flush(false);
    };
  }, [fire]);

  return { schedule, pendingIds };
}
