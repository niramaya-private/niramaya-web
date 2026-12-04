"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Rx } from "@/lib/types";

export interface Row { id: string; patient_id: string; patient_name: string | null; status: "active" | "ended"; source: string; language: string | null; started_at: string; ended_at: string | null }
interface Detail { draft: { status: string; data: { complaints: string[]; diagnosis: string[]; medicines: { name: string; dose_text?: string | null; action?: string }[] } } | null }

export type State = "active" | "review" | "done";
export interface Item extends Row {
  complaints: string[]; diagnosis: string[]; medicines: { name: string; dose_text?: string | null }[];
  notes: "confirmed" | "draft" | "none"; rx: Rx | null; state: State; minutes: number; loaded: boolean;
}

export const minutesOf = (r: Row) => Math.max(0, Math.round(((r.ended_at ? new Date(r.ended_at).getTime() : Date.now()) - new Date(r.started_at).getTime()) / 60000));
export const lasted = (min: number) => (min >= 60 ? (min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`) : `${min} min`);
/** What the consult was about, in one line: the diagnosis if there is one, else the complaint. */
export const about = (i: Item) => (i.diagnosis[0] ?? i.complaints.join(", "));

/**
 * Every consult with what the doctor needs to know about it: the notes state and the prescription state. A finished
 * consult whose notes or prescription are still a draft needs the doctor's review.
 */
export function useConsults() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [details, setDetails] = useState<Record<string, Detail | null>>({});
  const [rxs, setRxs] = useState<Record<string, Rx[]>>({});
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    api<Row[]>("/api/consults?limit=100").then((r) => {
      setRows(r.data);
      r.data.forEach((c) => api<Detail>(`/api/consults/${c.id}`).then((d) => setDetails((p) => ({ ...p, [c.id]: d.data }))).catch(() => setDetails((p) => ({ ...p, [c.id]: null }))));
      const patients = Array.from(new Set(r.data.filter((c) => c.status === "ended").map((c) => c.patient_id)));
      patients.forEach((id) => api<Rx[]>(`/api/patients/${id}/prescriptions`).then((x) => setRxs((p) => ({ ...p, [id]: x.data }))).catch(() => setRxs((p) => ({ ...p, [id]: [] }))));
    }).catch(setError);
  }, []);
  useEffect(() => { load(); }, [load]);

  const items: Item[] | null = rows && rows.map((r) => {
    const d = details[r.id];
    const draft = d?.draft ?? null;
    const rx = (rxs[r.patient_id] ?? []).find((x) => x.consult_id === r.id) ?? null;
    const notes = !draft ? "none" : draft.status === "confirmed" ? "confirmed" : "draft";
    const state: State = r.status === "active" ? "active" : notes === "draft" || rx?.status === "draft" ? "review" : "done";
    return {
      ...r, complaints: draft?.data.complaints ?? [], diagnosis: draft?.data.diagnosis ?? [], medicines: (draft?.data.medicines ?? []).filter((m) => m.action !== "stop"),
      notes, rx, state, minutes: minutesOf(r), loaded: d !== undefined && (r.status === "active" || rxs[r.patient_id] !== undefined),
    };
  });
  return { items, error, reload: load };
}
