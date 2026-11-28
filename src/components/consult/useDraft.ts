"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Draft, DraftData } from "@/lib/types";
import { touchedBetween } from "./format";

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

/** A medicine row that is not named yet is never sent (the server keeps only named medicines), so a refresh must not drop it. */
const unsaved = (m: { name: string }) => m.name.trim().length < 2;
function keepLocalRows(server: DraftData, local: DraftData): DraftData {
  const rows = local.medicines.filter(unsaved);
  return rows.length ? { ...server, medicines: [...server.medicines, ...rows] } : server;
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
  const touched = useRef<Set<string>>(new Set());  // what the doctor changed since the last save, so a refresh that lands meanwhile is not overwritten

  useEffect(() => { if (!dirty.current && server) { const d = server.status === "confirmed" ? server.data : keepLocalRows(server.data, latest.current); latest.current = d; setData(d); } }, [server]);

  const save = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current || locked) return;
    sent.current = rev.current;
    setSaving(true);
    const sentTouched = [...touched.current];
    try {
      const r = await api<Draft>(`/api/consults/${consultId}/draft`, { method: "PATCH", body: { ...body(latest.current), touched: sentTouched } });
      setSaveError(null);
      sentTouched.forEach((k) => touched.current.delete(k));
      if (rev.current === sent.current) { dirty.current = false; const d = keepLocalRows(r.data.data, latest.current); latest.current = d; setData(d); }
      onSaved();
    } catch (x) { setSaveError((x as Error).message); }
    finally { setSaving(false); }
  }, [consultId, locked, onSaved]);

  const edit = useCallback((fn: (d: DraftData) => DraftData) => {
    if (locked) return;
    const prev = latest.current;
    const next = fn(prev);
    touchedBetween(prev, next).forEach((k) => touched.current.add(k));
    latest.current = next;
    setData(next);
    rev.current += 1; dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, SAVE_MS);
  }, [locked, save]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { data, edit, flush: save, saving, saveError, dirty: () => dirty.current };
}
