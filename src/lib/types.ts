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
export interface AuditRow { id: number; ts: string; action: string; outcome: string; actor_role: string | null; request_id: string | null; details: Record<string, unknown> | null }

export interface LiveEvent { seq: number; type: string; data: Record<string, unknown>; ts: string }
