"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Draft, DraftData } from "@/lib/types";

export const EMPTY: DraftData = { complaints: [], history: [], examination: [], diagnosis: [], medicines: [], advice: [], tests: [], procedures: [], follow_up_days: null };
const SAVE_MS = 700;

/** The fields the doctor may change. The server owns sources, owned, dismissed, acks and engine. */
function body(d: DraftData) {
  return {
    complaints: d.complaints, history: d.history ?? [], examination: d.examination ?? [], diagnosis: d.diagnosis, advice: d.advice, tests: d.tests ?? [],
    follow_up_days: d.follow_up_days, procedures: d.procedures ?? [],
    medicines: d.medicines.filter((m) => m.name.trim().length >= 2),
  };
}

/**
 * The draft as the doctor sees it. The machine keeps refreshing it from the transcript; the doctor's edits are sent
 * to the server a moment after they stop typing, and the server keeps what they added or changed and what they
 * removed. While an edit is waiting to be saved the screen shows the local copy, never the server's.
 */
export function useDraft(consultId: string, server: Draft | null, locked: boolean, onSaved: () => void) {
  const [data, setData] = useState<DraftData>(server?.data ?? EMPTY);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const rev = useRef(0);        // bumps on every local edit
  const sent = useRef(0);       // the rev the last request carried
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(data);
  latest.current = data;

  useEffect(() => { if (!dirty.current && server) setData(server.data); }, [server]);

  const save = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current || locked) return;
    sent.current = rev.current;
    setSaving(true);
    try {
      const r = await api<Draft>(`/api/consults/${consultId}/draft`, { method: "PATCH", body: body(latest.current) });
      setSaveError(null);
      if (rev.current === sent.current) { dirty.current = false; setData(r.data.data); }
      onSaved();
    } catch (x) { setSaveError((x as Error).message); }
    finally { setSaving(false); }
  }, [consultId, locked, onSaved]);

  const edit = useCallback((fn: (d: DraftData) => DraftData) => {
    if (locked) return;
    setData((prev) => fn(prev));
    rev.current += 1; dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, SAVE_MS);
  }, [locked, save]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { data, edit, flush: save, saving, saveError, dirty: () => dirty.current };
}
