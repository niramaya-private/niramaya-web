"use client";
import { useParams } from "next/navigation";
import { PatientAssistant } from "@/components/patient-assistant/PatientAssistant";

/** Every page in the patient section carries the floating assistant, scoped to the open patient when there is one. */
export default function PatientsLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id?: string }>();
  return <>{children}<PatientAssistant patientId={id ?? null} /></>;
}
