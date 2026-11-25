"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Shell } from "@/components/Shell";
import { Badge, EmptyState, ErrorNote, Loading, PageHeader } from "@/components/ui";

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
      <div className="mb-4 flex gap-2" role="group" aria-label={t("consults.filter")}>
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => router.replace(f === "all" ? "/consults" : `/consults?status=${f}`)}
            className={`press rounded-full border px-4 py-1 text-sm ${filter === f ? "border-neem-600 bg-neem-50 font-medium text-neem-700" : "border-line text-muted hover:text-ink"}`}>{t(`consults.f.${f}`)}</button>))}
      </div>
      {error && <ErrorNote message={error} />}
      {!rows && !error && <Loading />}
      {rows && rows.length === 0 && <EmptyState message={t("consults.empty")} action={<Link href="/desk" className="text-sm font-medium text-neem-700 underline">{t("nav.desk")}</Link>} />}
      {rows && rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-wash text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-2">{t("consults.col.when")}</th><th>{t("consults.col.patient")}</th><th>{t("consults.col.status")}</th><th>{t("consults.col.source")}</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="cursor-pointer border-t border-line hover:bg-neem-50" onClick={() => router.push(`/consults/${r.id}`)}>
                <td className="px-4 py-3 font-data text-xs">{new Date(r.started_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                <td className="font-medium"><Link href={`/consults/${r.id}`} className="hover:underline">{r.patient_name ?? "?"}</Link></td>
                <td><Badge tone={r.status === "active" ? "confirmed" : "neutral"}>{t(`consult.status.${r.status}`)}</Badge></td>
                <td className="text-muted">{t(`consult.source.${r.source}`)}{r.language ? ` · ${r.language}` : ""}</td>
              </tr>))}</tbody>
          </table>
        </div>)}
    </div>
  );
}

export default function ConsultsPage() {
  return <Shell roles={["doctor"]}><Suspense><List /></Suspense></Shell>;
}
