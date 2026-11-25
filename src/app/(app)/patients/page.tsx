"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { DoctorPatient } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, EmptyState, ErrorNote, PageHeader } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { Panel, Skeleton } from "@/components/app/primitives";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function PatientsPage() {
  const { t, err } = useT();
  const [rows, setRows] = useState<DoctorPatient[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<DoctorPatient[]>("/api/doctor/patients").then((r) => setRows(r.data)).catch((x) => setError(err(x))); }, [err]);
  const shown = (rows ?? []).filter((p) => (p.name ?? "").toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title={t("nav.patients_short")} purpose={t("patients.purpose")} />
      <div className="relative mb-22 max-w-[420px]">
        <Icon name="search" size={16} className="pointer-events-none absolute left-18 top-1/2 -translate-y-1/2 text-dim-2" />
        <Input data-primary-search type="search" aria-label={t("patients.search")} placeholder={t("patients.search")} value={q} onChange={(e) => setQ(e.target.value)} className="pl-44" />
      </div>
      {error && <ErrorNote message={error} />}
      {!rows && !error && (
        <Panel aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="grid grid-cols-row items-center gap-x-14 border-b border-rule py-12 last:border-b-0"><Skeleton className="h-chip w-chip" /><Skeleton className="h-14 w-[40%]" /><Skeleton className="h-14 w-[80px]" /></div>)}</Panel>
      )}
      {rows && shown.length === 0 && <EmptyState message={t("patients.empty")} action={<Link href="/desk" className="rounded-xs text-caption text-ink underline underline-offset-[3px]">{t("nav.desk")}</Link>} />}
      {shown.length > 0 && (
        <Panel className="p-0">
          <ul data-stagger className="m-0 list-none p-0">
            {shown.map((p, i) => (
              <li key={p.id} className="row-stagger border-b border-rule last:border-b-0" style={{ ["--i" as string]: i }}>
                <Link href={`/patients/${p.id}`} className="grid grid-cols-row items-center gap-x-14 px-22 py-14 text-ink no-underline transition-colors duration-hover ease-out hover:bg-ink-wash">
                  <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(p.name ?? "?").slice(0, 1)}</span>
                  <span className="min-w-0 text-body-s">
                    <span className="block truncate font-semibold">{p.name ?? p.id.slice(0, 8)}</span>
                    <span className="mt-2 block truncate font-num text-micro uppercase tracking-micro text-dim-2">{t("chart.access_until", { time: hhmm(p.access_expires_at) })}</span>
                  </span>
                  <Badge tone="info">{p.scopes.join(", ")}</Badge>
                </Link>
              </li>))}
          </ul>
        </Panel>)}
    </div>
  );
}
