"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Badge, EmptyState, ErrorNote, PageHeader } from "@/components/ui";
import { Segmented } from "@/components/app/form";
import { Panel, Row, RowName, Skeleton } from "@/components/app/primitives";

interface Row { id: string; patient_id: string; patient_name: string | null; status: "active" | "ended"; source: string; language: string | null; started_at: string; ended_at: string | null }
const FILTERS = ["all", "active", "ended"] as const;

function List() {
  const { t, err } = useT();
  const router = useRouter();
  const filter = (useSearchParams().get("status") ?? "all") as (typeof FILTERS)[number];
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setRows(null);
    api<Row[]>(`/api/consults${filter === "all" ? "" : `?status=${filter}`}`).then((r) => setRows(r.data)).catch((x) => setError(err(x)));
  }, [filter, err]);

  return (
    <div>
      <PageHeader title={t("nav.consults")} purpose={t("consults.purpose")} />
      <Segmented name="consult-filter" ariaLabel={t("consults.filter")} value={filter} className="mb-22"
        onChange={(f) => router.replace(f === "all" ? "/consults" : `/consults?status=${f}`)}
        options={FILTERS.map((f) => ({ value: f, label: t(`consults.f.${f}`) }))} />
      {error && <ErrorNote message={error} />}
      {!rows && !error && (
        <Panel aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="grid grid-cols-row items-center gap-x-14 border-b border-rule py-12 last:border-b-0"><Skeleton className="h-chip w-chip" /><Skeleton className="h-14 w-[40%]" /><Skeleton className="h-14 w-[80px]" /></div>)}</Panel>
      )}
      {rows && rows.length === 0 && <EmptyState message={t("consults.empty")} action={<Link href="/desk" className="rounded-xs text-caption text-ink underline underline-offset-[3px]">{t("nav.desk")}</Link>} />}
      {rows && rows.length > 0 && (
        <Panel className="py-4">
          <div data-stagger>
            {rows.map((r, i) => (
              <Row key={r.id} className="row-stagger" style={{ ["--i" as string]: i }}>
                <span aria-hidden className="grid h-chip w-chip place-items-center rounded-pill border-panel border-ink font-num text-caption uppercase">{(r.patient_name ?? "?").slice(0, 1)}</span>
                <RowName name={r.patient_name ?? "?"} href={`/consults/${r.id}`} sub={`${new Date(r.started_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ${t(`consult.source.${r.source}`)}${r.language ? ` · ${r.language}` : ""}`} />
                <Badge tone={r.status === "active" ? "confirmed" : "neutral"}>{t(`consult.status.${r.status}`)}</Badge>
              </Row>))}
          </div>
        </Panel>)}
    </div>
  );
}

export default function ConsultsPage() {
  return <Suspense><List /></Suspense>;
}
