export type Role = "patient" | "doctor" | "admin" | "frontdesk";

export interface User { id: string; identifier: string; role: Role; name: string | null; preferred_language: string }
export interface Tokens { access_token: string; refresh_token: string; expires_in: number; user: User }

export interface PatientProfile { id: string; name: string | null; date_of_birth: string | null; sex: string | null; blood_group: string | null; preferred_language: string }
export interface Allergy { id: string; substance: string; reaction: string | null; severity: string | null }
export interface Condition { id: string; name: string; status: string; since: string | null; notes: string | null }
export interface Medication { id: string; name: string; dose_text: string; times: string[]; status: string; source: string; instructions: string | null }
export interface VitalSummary { type: string; unit: string; latest: { value: number; value2: number | null; flag: string; measured_at: string }; readings_7d: number; avg_7d: number; abnormal_7d: number }
export interface Lab { id: string; analyte: string; value: number; unit: string | null; ref_low: number | null; ref_high: number | null; flag: "low" | "high" | "normal" | "unknown"; status: "draft" | "confirmed" | "discarded"; document_id: string | null }
export interface Doc { id: string; filename: string; mime: string; status: string; note: string | null; created_at: string }
export interface DoctorPatient { id: string; name: string | null; scopes: string[]; access_expires_at: string }
export interface Device { id: string; name: string; status: string; doctor_name: string | null; last_seen_at: string | null; secret?: string }

export interface LiveEvent { seq: number; type: string; data: Record<string, unknown>; ts: string }

export interface Segment { seq: number; speaker: string; text: string; lang: string | null; source: string; speaker_by?: "typed" | "guess" | "manual" }
export interface DraftMed {
  name: string; generic?: string | null; dose_text: string | null; times: string[]; duration_days: number | null;
  food: "after_food" | "before_food" | "with_food" | "empty_stomach" | null; action: "start" | "stop";
  matched?: boolean; needs_review?: string[]; instructions?: string | null; route?: string | null; source_seqs?: number[]; prn?: boolean; ongoing?: boolean;
}
export interface DraftProc { name: string; procedure_id: string | null; matched: boolean }
export interface DraftData {
  complaints: string[]; diagnosis: string[]; medicines: DraftMed[]; advice: string[]; tests?: string[]; follow_up_days: number | null; engine?: string;
  history?: string[]; examination?: string[]; procedures?: DraftProc[]; notices?: string[];
  /** section, then item key, then the transcript line numbers it came from. Server owned, never sent back. */
  sources?: Record<string, Record<string, number[]>>; owned?: string[]; dismissed?: string[];
}
export interface Draft { status: "draft" | "confirmed"; version: number; edited: boolean; data: DraftData }
export interface Consult {
  id: string; patient_id: string; patient_name?: string | null; status: "active" | "ended"; source: string; language: string | null; segments: Segment[]; draft: Draft | null;
  avatar_seed?: string | null; age?: number | null; sex?: string | null; started_at?: string; ended_at?: string | null;
}
export type FlagSeverity = "stop" | "check" | "info" | "not_checked";
export interface RiskFlag {
  key: string; severity: FlagSeverity; title: string; why: string; subject: string | null; kind: "history" | "medicine" | "procedure"; rule_id: string | null;
  requires_reason: boolean; override: { reason: string; approval: string | null; resolved: boolean } | null; procedure?: string; blocks_signing?: boolean; drug?: string; other?: string | null;
  /** Other flag keys that read exactly the same on screen and were folded into this one (the reason is recorded for all of them). */
  aliases?: string[];
}
export interface HistoryGlanceData {
  age: number | null; sex: string | null; language: string | null; allergies_known: boolean;
  allergies: { id: string; substance: string; reaction: string | null; severity: string | null }[];
  conditions: { id: string; name: string; status: string }[];
  medicines: { id: string; name: string; dose_text: string; times: string[] }[];
  labs: { analyte: string; value: number; unit: string | null; flag: string; state: string; date: string }[];
  last_visit: { date: string; diagnosis: string[]; confirmed: boolean } | null;
}
export interface RiskReport { history: HistoryGlanceData; flags: RiskFlag[]; counts: Record<FlagSeverity, number>; open: string[]; waiting_review: string[]; blocking: string[] }
export interface FinalizeResult {
  sent: boolean; created: boolean; pdf_path: string | null; prescription: Rx | null;
  message: { id: string; title: string; body: string; status: string; sent_at: string | null; pdf_path: string | null } | null;
}
export interface UnresolvedFlag { key: string; title: string; severity: FlagSeverity; waiting_review: boolean }
export interface Alert { key: string; code: string; severity: "info" | "warning" | "critical"; drug: string; other: string | null; message: string; requires_ack: boolean; blocks_signing: boolean }
export interface Coverage { drug: string; level: "full" | "partial" | "none"; via: string | null; ingredients: string[] }
export interface Safety { alerts: Alert[]; engine: string; disclaimer?: string; coverage?: Coverage[]; sources?: { name: string; licence: string; status: string; url: string }[] }
export interface RxItem extends DraftMed { id: string; generic: string | null }
export interface Rx {
  id: string; number: string | null; patient_id: string; consult_id?: string | null; status: "draft" | "signed" | "voided"; language: string;
  diagnosis: string[]; advice: string[]; tests?: string[]; follow_up_days: number | null; items: RxItem[]; safety?: Safety; created_at: string; signed_at: string | null;
}
export interface Vax { id: string; vaccine: string; dose_number: number | null; administered_on: string; provider: string | null; source: "patient" | "doctor"; status: "draft" | "confirmed" }
export interface Appt { id: string; starts_at: string; status: string; display_status?: string; reason: string | null; patient_id: string; patient_name: string | null; age: number | null }
export interface BodyArea { id: string; area: string; side: "left" | "right" | "both" | null; status: "unwell" | "operated" | "implant"; note: string | null; source: string; confirmed: boolean; noted_at: string }
export interface CareItem { id: string; kind: "advice" | "test" | "follow_up"; text: string; due_on: string | null; status: string }
export interface VisitSummary { id: string; number: string | null; language: string; lines: string[]; machine_translated: boolean; created_at: string }
export interface Finding {
  key: string; kind: string; severity: "stop" | "check" | "info" | "not_checked"; title: string; why: string; rule_id: string; rule_reviewed: boolean;
  sources: { type: string; id: string; label: string }[]; ask_patient: boolean; requires_reason: boolean;
  override: { reason: string; approval: string | null; resolved: boolean } | null; patient_answer: string | null;
}
export interface ProcedureCheck {
  id: string; consult_id: string; procedure: string; summary: "stop" | "check" | "nothing_found"; findings: Finding[];
  coverage: { checked: string[]; not_checked: string[]; statement: string | null; ruleset: { engine: string; reviewed: boolean } };
  open_stops: number; can_proceed: boolean; patient_asked: number; patient_answered: number; notice: string;
}
export interface ProcedureInfo { id: string; name: string; category: string; aliases: string[]; laterality: boolean; bleeding_risk: string }

export interface RosterVital { value: number; value2?: number | null; unit: string; measured_at: string; flag?: string; source?: string }
export interface RosterRow {
  patient_id: string; name: string | null; age: number | null; language: string | null;
  access: { active: boolean; until: string | null };
  last_synced_at: string | null;
  vitals: Record<string, RosterVital | null | undefined>;
  adherence_7d: number | null; open_flags: number | null; last_consult_at: string | null;
}
export interface MonitoringPoint { t?: string; day?: string; measured_at?: string; flag?: string; value: number; value2?: number | null }
export interface MonitoringSeries { type: string; unit: string; source: string | string[] | null; last_synced_at: string | null; points: MonitoringPoint[] }
export interface PatientMessage { id: string; title: string; body: string; kind: "note" | "reminder" | "followup"; status: "draft" | "sent" | "read"; created_at: string; read_at?: string | null }
export type KbKind = "rule" | "protocol" | "note";
export interface KbEntry { id: string; title: string; body: string; kind: KbKind; tags: string[]; enabled: boolean; created_at?: string; updated_at?: string }
export interface KbCaseSummary { problem?: string | string[] | null; diagnosis?: string | string[] | null; medicines?: string | string[] | null; advice?: string | string[] | null; follow_up?: string | null; confirmed?: boolean }
export interface KbCase { id: string; summary: KbCaseSummary | string | null; text?: string | null; label?: string | null; consult_id?: string | null; created_at: string }
export interface Wrapup { case_memory_saved: boolean; case_memory_id?: string | null; summary: KbCaseSummary | string | null; draft_message: { id: string; title: string; body: string; status: "draft" | "sent" | "read" } | string | null; status?: string }
