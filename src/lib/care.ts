"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useCoalesced, useLiveEvents } from "./live";
import { useT } from "@/i18n";
import type { Alert, Coverage } from "./types";

/** Shapes of the care request, referral, check-in, summary and abnormal result routes (specs 0041 and 0042). */

export type AlertSeverity = "none" | "info" | "warning" | "critical";

export interface RefillRequest {
  id: string; status: "requested" | "approved" | "declined" | "cancelled"; display_status?: "sent" | "approved" | "declined" | "cancelled"; status_key: string;
  reason: string | null; doctor_note: string | null; created_at: string; decided_at: string | null;
  medicine: { id: string; name: string; generic: string | null; dose_text: string; times: string[] };
  patient: { id: string; name: string | null; age: number | null };
  consent_active: boolean;
  safety: { status: "draft"; max_severity: AlertSeverity; alert_count: number; alerts: Alert[]; coverage?: Coverage[]; engine?: string; checked_at: string };
  renewal: { prescription_id: string; status: "draft" | "signed" | "voided"; number: string | null; status_key: string } | null;
}

export interface PendingAppointment {
  id: string; starts_at: string; status: string; reason: string | null; confirmation: "pending" | "confirmed" | "declined";
  confirmation_key: string; display_status?: string; decline_note: string | null; rescheduled_from: string | null; patient_id: string; patient_name: string | null; age: number | null;
}

export interface ThreadMessage { id: string; sender: "patient" | "doctor"; body: string; created_at: string; read_at: string | null }

/** A system item (not a conversation): GET /api/me/notifications. The server sends the kind and short params, this app writes the words. */
export interface AppNotification {
  id: string; kind: string; params: Record<string, string>; target: { screen: string; id: string; tab?: string; section?: string } | null;
  patient_id: string | null; created_at: string; read_at: string | null; unread: boolean;
}
export interface ThreadRow { patient: { id: string; name: string | null }; last_message: ThreadMessage | null; unread: number; consent_active: boolean }

export type TaskState = "open" | "overdue" | "done" | "cancelled";
export interface CareTask {
  id: string; title: string; instructions: string | null; due_at: string; measure_type: string | null; state: TaskState; state_key: string; late: boolean;
  completed_at: string | null; completion_note: string | null;
  reading: { type: string; value: number; value2: number | null; unit: string; measured_at: string; flag: string } | null;
  patient?: { id: string; name: string | null };
}

export type ReferralStatus = "sent" | "patient_accepted" | "doctor_accepted" | "completed" | "declined" | "revoked" | "expired";
export interface ReferralAttachment { type: "lab" | "prescription" | "document" | "summary"; id: string | null; label: string }
export interface Referral {
  id: string; status: ReferralStatus; urgency: "routine" | "soon" | "urgent"; reason: string; note: string; note_status: "confirmed";
  patient: { id: string; name: string | null } | null;
  from_doctor: { id: string; name: string };
  to: { kind: "doctor"; id: string; name: string } | { kind: "external"; name: string; specialty: string | null; contact: string | null };
  attachments: ReferralAttachment[]; access_days: number; offer_expires_at: string; grant_expires_at: string | null;
  declined_by: "patient" | "doctor" | null; decline_reason: string | null; reply: { text: string; by: string; at: string } | null;
  events: { status: ReferralStatus; role: string; at: string }[]; created_at: string; updated_at: string;
}
export interface ReferralPacket {
  referral: Referral; patient: { id: string; name: string | null; age: number | null; sex: string | null }; note: string; reason: string; urgency: string;
  labs: ({ id: string; analyte: string; value: number; unit: string | null; flag: string; ref_low: number | null; ref_high: number | null; unavailable?: undefined } | { unavailable: true; label: string })[];
  prescriptions: ({ id: string; number: string | null; status: string; items: { name: string; dose_text: string | null; times: string[]; action: string }[]; unavailable?: undefined } | { unavailable: true; label: string })[];
  documents: ({ id: string; filename: string; mime: string; size: number; unavailable?: undefined } | { unavailable: true; label: string })[];
  summary: { lines: string[]; status: "confirmed" } | null;
}
export interface DraftNote { text: string; status: "draft"; citations: { n: number; type: string; id: string | null; label: string }[]; engine: string }

export interface Checkin {
  id: string; appointment_id: string | null; starts_at: string | null; status: string; created_at: string;
  answers: { symptoms?: { name: string; severity?: string | null }[]; duration_text?: string | null; what_changed?: string | null; questions?: string[]; medicines_taken?: { name: string; taken: boolean; note?: string | null }[] };
}
export interface Brief {
  checkin_id: string; status: "draft" | "confirmed"; engine: string; generated_at: string;
  sections: { heading: string; bullets: { text: string; cite: { source: string; ref: string | null; label: string } }[] }[];
  edited_text: string | null; confirmed_by: string | null; confirmed_at: string | null;
}

export interface VisitSummaryDoc {
  id: string; prescription_id: string; number: string | null; language: "en" | "hi"; status: "draft" | "released";
  lines: { text: string; text_local?: string | null; cite: { type: string; id: string | null; field: string | null } | null }[];
  machine_translated: boolean; released_at: string | null; language_options: string[];
}

export interface AbnormalResult {
  id: string; patient: { id: string; name: string | null }; analyte: string; value: number | null; unit: string | null; ref_low: number | null; ref_high: number | null;
  flag: "low" | "high" | "unknown"; state: "draft" | "confirmed"; severity: "critical" | "high" | "moderate" | "unknown"; deviation_pct: number | null;
  age_hours: number; created_at: string; document_id: string | null;
}

export interface Badges { threads_unread: number; refills_requested: number; appointments_pending: number; tasks_overdue: number; tasks_done_recent: number; messages_unread?: number; notifications_unread?: number }
export const inboxBadge = (b: Badges | null) => (b ? b.threads_unread + b.refills_requested + b.appointments_pending + b.tasks_overdue : 0);

/** Tell the rail to refetch its counts after something in the inbox changed. */
export const BADGES_EVENT = "niramaya:badges";
export const refreshBadges = () => window.dispatchEvent(new Event(BADGES_EVENT));

/** One list from the API with its loading and failure state. `null` means not loaded yet. */
export function useLoad<T>(path: string | null, live: string[] = []) {
  const { err } = useT();
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!path) return;
    setError(null); setCode(null);
    try { const r = await api<T>(path); setData(r.data); setMeta(r.meta); }
    catch (x) { setError(err(x)); setCode((x as { code?: string }).code ?? null); setData((d) => d); }
  }, [path, err]);
  useEffect(() => { setData(null); void load(); }, [load]);
  // Frames that change this list refetch it once after a burst, and after a reconnect that may have missed some.
  const later = useCoalesced(() => { void load(); }, 250);
  useLiveEvents((e) => { if (e.type === "resync" || live.includes(e.type)) later(); });
  return { data, meta, error, code, reload: load };
}

export const alertTone = (s: Alert["severity"]) => (s === "critical" ? "stop" : s === "warning" ? "check" : "info") as "stop" | "check" | "info";
