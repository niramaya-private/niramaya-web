"use client";
import { useT } from "@/i18n";
import { fmtDate } from "@/lib/format";
import type { KbCase } from "@/lib/types";
import { Icon } from "@/components/app/icons";

const list = (v: string | string[] | null | undefined) => (Array.isArray(v) ? v.join("; ") : v ?? "");

/** A finished consult the assistant remembers, de-identified: the problem as the title, then what was found and done. */
export function CaseCard({ c, onDelete }: { c: KbCase; onDelete: () => void }) {
  const { t, lang } = useT();
  const sm = typeof c.summary === "object" && c.summary ? c.summary : null;
  const title = sm ? list(sm.problem) : typeof c.summary === "string" ? c.summary : c.text ?? "";
  const lines = sm ? ([["kb.case.diagnosis", sm.diagnosis], ["kb.case.medicines", sm.medicines], ["kb.case.advice", sm.advice], ["kb.case.follow_up", sm.follow_up]] as const).filter(([, v]) => list(v)) : [];
  return (
    <article className="group relative flex h-full min-h-[236px] flex-col rounded-panel border-hair border-rule bg-surface p-22">
      <div className="flex items-center justify-between gap-10">
        <span className="inline-flex items-center gap-4 rounded-pill border-hair border-dashed border-dim px-10 py-2 font-sans text-caption font-medium text-dim-2"><Icon name="clock" size={11} />{t("kb.learned")}</span>
        <span className="font-sans text-caption text-dim-2">{fmtDate(c.created_at, lang, { day: "numeric", month: "short" })}</span>
      </div>
      <h3 className="m-0 mt-14 break-words font-serif text-[22px] font-medium leading-[1.2] text-ink">{title || t("kb.case.untitled")}</h3>
      {lines.length > 0 && (
        <dl className="m-0 mt-10 grid grid-cols-[auto_1fr] gap-x-14 gap-y-4 font-sans text-body-s">
          {lines.map(([k, v]) => (<div key={k} className="contents"><dt className="text-dim-2">{t(k)}</dt><dd className="m-0 line-clamp-2 break-words text-ink">{list(v)}</dd></div>))}
        </dl>)}
      <div className="mt-auto flex justify-end pt-[16px] opacity-0 transition-opacity duration-hover ease-out focus-within:opacity-100 group-hover:opacity-100">
        <button type="button" onClick={onDelete} className="inline-flex items-center gap-6 rounded-pill border-hair border-line bg-surface px-12 py-4 font-sans text-caption font-semibold text-alert hover:bg-ink-wash"><Icon name="close" size={12} />{t("kb.delete")}</button>
      </div>
    </article>
  );
}
