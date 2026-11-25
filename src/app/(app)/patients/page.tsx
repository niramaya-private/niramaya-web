"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { DoctorPatient } from "@/lib/types";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, EmptyState, ErrorNote, Loading, PageHeader } from "@/components/ui";

function List() {
  const { t, err } = useT();
  const [rows, setRows] = useState<DoctorPatient[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<DoctorPatient[]>("/api/doctor/patients").then((r) => setRows(r.data)).catch((x) => setError(err(x))); }, [err]);
  const shown = (rows ?? []).filter((p) => (p.name ?? "").toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title={t("nav.patients_short")} purpose={t("patients.purpose")} />
      <input aria-label={t("nav.search")} placeholder={t("nav.search")} value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 h-10 w-full max-w-sm rounded-lg border border-line bg-surface px-3 text-sm focus:border-neem-600" />
      {error && <ErrorNote message={error} />}
      {!rows && !error && <Loading />}
      {rows && shown.length === 0 && <EmptyState message={t("patients.empty")} action={<Link href="/desk" className="text-sm font-medium text-neem-700 underline">{t("nav.desk")}</Link>} />}
      {shown.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {shown.map((p) => (
            <li key={p.id}><Link href={`/patients/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-neem-50">
              <span className="font-medium">{p.name ?? p.id.slice(0, 8)}</span>
              <span className="flex items-center gap-2"><Badge tone="info">{p.scopes.join(", ")}</Badge><span className="font-data text-xs text-muted">{t("chart.access_until", { time: new Date(p.access_expires_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })}</span></span>
            </Link></li>))}
        </ul>)}
    </div>
  );
}

export default function PatientsPage() {
  return <Shell roles={["doctor"]}><List /></Shell>;
}
