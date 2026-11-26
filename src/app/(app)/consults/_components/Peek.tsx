"use client";
import Link from "next/link";
import { openFile } from "@/lib/api";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Avatar, Helper, SidePanel } from "@/components/app/primitives";
import { useToast } from "@/components/ui/Toast";
import { lasted, type Item } from "./data";

/** One consult at a glance, beside the list: what it was about, the medicines, the prescription, and the way in. */
export function ConsultPeek({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const { t, err, lang } = useT();
  const { showToast } = useToast();
  const h = "m-0 mb-8 font-sans text-caption font-semibold text-dim-2";
  return (
    <SidePanel open={!!item} onClose={onClose} side="right" width={460} title={item?.patient_name ?? ""}>
      {item && (
        <div className="flex flex-col gap-24 px-24 pb-24 pt-4">
          <div className="flex items-center gap-16">
            <Avatar name={item.patient_name ?? "?"} seed={item.patient_id} size={56} />
            <div className="min-w-0">
              <p className="m-0 font-sans text-body-s text-ink">{new Date(item.started_at).toLocaleString(lang, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
              <p className="m-0 mt-2 font-sans text-caption text-dim-2">{lasted(item.minutes)} · {t(`consult.status.${item.status}`)}{item.notes !== "none" ? ` · ${t(item.notes === "confirmed" ? "chart.state.confirmed" : "chart.state.draft")}` : ""}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-8">
            <Link href={`/consults/${item.id}`} className="inline-flex items-center rounded-pill bg-ink px-24 py-12 font-sans text-body-s font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{item.state === "review" ? t("consults.review_go") : item.state === "active" ? t("desk.resume") : t("consults.open")}</Link>
            {item.rx && item.rx.status !== "draft" && <Button variant="ghost" onClick={() => openFile(`/api/prescriptions/${item.rx!.id}/pdf`).catch((x) => showToast(err(x), "error"))}>{t("chart.open_pdf")}</Button>}
          </div>
          <section><h3 className={h}>{t("consults.peek.complaints")}</h3>{item.complaints.length ? <p className="m-0 font-sans text-body-s text-ink">{item.complaints.join(", ")}</p> : <Helper>{t("consults.no_notes")}</Helper>}</section>
          {item.diagnosis.length > 0 && <section><h3 className={h}>{t("consults.peek.diagnosis")}</h3><p className="m-0 font-sans text-body-s text-ink">{item.diagnosis.join(", ")}</p></section>}
          <section><h3 className={h}>{t("consult.medicines")}</h3>
            {item.medicines.length === 0 ? <Helper>{t("common.none")}</Helper> : <ul className="m-0 list-none p-0">{item.medicines.map((m, k) => <li key={k} className="flex justify-between border-b border-rule py-8 font-sans text-body-s last:border-b-0"><span className="font-semibold text-ink">{m.name}</span><span className="text-dim-2">{m.dose_text ?? ""}</span></li>)}</ul>}
          </section>
          {item.rx && <section><h3 className={h}>{t("chart.prescriptions")}</h3><p className="m-0 font-sans text-body-s text-ink">{item.rx.number ?? "–"} <span className="text-dim-2">{t(`rx.status.${item.rx.status}`)}</span></p></section>}
        </div>)}
    </SidePanel>
  );
}
