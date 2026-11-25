"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { DoctorPatient } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, EmptyState, ErrorNote, PageHeader } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { Panel, Row, RowName, Skeleton } from "@/components/app/primitives";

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
        <Panel className="py-4">
          <div data-stagger>
            {shown.map((p, i) => (
              <Row key={p.id} className="row-stagger" style={{ ["--i" as string]: i }}>
                <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(p.name ?? "?").slice(0, 1)}</span>
                <RowName name={p.name ?? p.id.slice(0, 8)} href={`/patients/${p.id}`} sub={t("chart.access_until", { time: hhmm(p.access_expires_at) })} />
                <Badge tone="info">{p.scopes.join(", ")}</Badge>
              </Row>))}
          </div>
        </Panel>)}
    </div>
  );
}
