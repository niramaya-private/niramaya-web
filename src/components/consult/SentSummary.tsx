"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fetchBlob } from "@/lib/api";
import type { Consult, DraftData, Rx } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, StateBadge } from "@/components/ui";
import { Icon } from "@/components/app/icons";
import { Helper, SectionLabel } from "@/components/app/primitives";
import { fmtDate } from "./format";

interface Wrap { case_memory_saved: boolean; summary: unknown; draft_message: { status: string; sent_at: string | null; pdf_path: string | null; title: string } | null }

/** After Confirm and send: the PDF the patient received, that it was sent, what the system learned, and the way back. */
export function SentSummary({ c, data }: { c: Consult; data: DraftData }) {
  const { t, lang } = useT();
  const [rx, setRx] = useState<Rx | null | undefined>(undefined);
  const [wrap, setWrap] = useState<Wrap | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState(false);

  useEffect(() => { api<Rx | null>(`/api/consults/${c.id}/prescription`).then((r) => setRx(r.data)).catch(() => setRx(null)); }, [c.id]);
  useEffect(() => { // the case memory is written in the background, so ask a few times
    let n = 0, stop = false;
    const tick = async () => {
      try { const r = await api<Wrap>(`/api/consults/${c.id}/wrapup`); if (stop) return; setWrap(r.data); if (r.data.case_memory_saved || ++n > 8) return; } catch { return; }
      setTimeout(tick, 1500);
    };
    void tick();
    return () => { stop = true; };
  }, [c.id]);
  useEffect(() => {
    if (!rx) return;
    let made: string | null = null, gone = false;
    fetchBlob(`/api/prescriptions/${rx.id}/pdf`).then((b) => { if (gone) return; made = URL.createObjectURL(b); setUrl(made); }).catch(() => setPdfError(true));
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [rx]);

  const sent = wrap?.draft_message && ["sent", "read"].includes(wrap.draft_message.status);
  const list = (xs?: string[]) => (xs ?? []).filter(Boolean);
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-22">
      <section className="flex min-h-0 flex-col overflow-hidden rounded-panel border-hair border-rule bg-surface">
        <div className="flex items-center justify-between gap-12 border-b border-rule px-22 py-14">
          <div className="flex items-center gap-10">
            <h2 className="m-0 font-disp text-h4">{rx?.number ?? t("rx.title")}</h2>
            {rx && <Badge tone="neutral"><Icon name="globe" size={10} />{rx.language}</Badge>}
          </div>
          {url && rx && <a href={url} download={`${rx.number ?? "prescription"}.pdf`} className="inline-flex items-center gap-8 rounded-pill border-panel border-ink bg-ink px-18 py-8 font-sans text-caption font-semibold text-bg no-underline"><Icon name="arrowUp" size={13} className="rotate-180" />{t("lc.download")}</a>}
        </div>
        <div className="min-h-0 flex-1 bg-ink-wash">
          {rx === null && <div className="p-22"><Helper>{t("lc.no_pdf")}</Helper></div>}
          {pdfError && <div className="p-22"><Helper>{t("lc.pdf_failed")}</Helper></div>}
          {url && <iframe title={t("lc.pdf_title")} src={url} className="h-full w-full border-0" />}
          {rx && !url && !pdfError && <div className="p-22"><Helper>{t("lc.pdf_loading")}</Helper></div>}
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-14 overflow-y-auto">
        <section className="rounded-panel border-hair border-ink bg-ink-wash p-22">
          <div className="flex items-center gap-10"><span className="grid h-32 w-32 place-items-center rounded-pill bg-ink text-bg"><Icon name="check" size={16} /></span>
            <div><h2 className="m-0 font-disp text-h4">{sent ? t("lc.sent_title") : t("lc.confirmed_title")}</h2>
              <p className="m-0 mt-2 font-sans text-caption text-dim-2">{sent && wrap?.draft_message?.sent_at ? t("lc.sent_at", { name: c.patient_name ?? "", date: fmtDate(lang, wrap.draft_message.sent_at) }) : t("lc.confirmed_sub")}</p></div></div>
          <div className="mt-14 flex flex-wrap items-center gap-8">
            <StateBadge state="confirmed" />
            {wrap?.case_memory_saved ? <Badge tone="confirmed"><Icon name="check" size={10} />{t("lc.learned")}</Badge> : <Badge tone="draft">{t("lc.learning")}</Badge>}
          </div>
          <div className="mt-18"><Link href="/desk" className="inline-flex w-full items-center justify-center rounded-pill border-panel border-ink bg-ink px-18 py-10 font-sans text-caption font-semibold text-bg no-underline">{t("lc.back_desk")}</Link></div>
        </section>
        <section className="rounded-panel border-hair border-rule bg-surface p-22">
          <h3 className="m-0 mb-12 font-disp text-h5">{t("lc.confirmed_notes")}</h3>
          {([["diagnosis", list(data.diagnosis)], ["complaints", list(data.complaints)], ["advice", list(data.advice)], ["tests", list(data.tests)]] as const).filter(([, xs]) => xs.length).map(([k, xs]) => (
            <div key={k} className="mb-12"><SectionLabel className="mb-4">{t(`lc.sec.${k}`)}</SectionLabel><p className="m-0 text-body-s leading-[1.5]">{xs.join("; ")}</p></div>))}
          {data.medicines.length > 0 && <div className="mb-12"><SectionLabel className="mb-4">{t("consult.medicines")}</SectionLabel>
            <ul className="m-0 list-none p-0">{data.medicines.map((m, i) => <li key={i} className="text-body-s leading-[1.6]"><b>{m.name}</b> <span className="text-dim-2">{[m.dose_text, m.duration_days ? t("rx.days_short", { n: m.duration_days }) : null].filter(Boolean).join(" · ")}</span></li>)}</ul></div>}
          {data.follow_up_days && <p className="m-0 text-body-s"><span className="text-dim-2">{t("consult.follow_up")}:</span> {data.follow_up_days}</p>}
        </section>
      </aside>
    </div>
  );
}
