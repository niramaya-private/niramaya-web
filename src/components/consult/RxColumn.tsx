"use client";
import { useState } from "react";
import type { DraftData, DraftMed, RiskFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { SectionLabel } from "@/components/app/primitives";
import { FlagNote } from "./FlagChip";
import { blankMed, MedicineEditor } from "./MedicineEditor";
import { SourceChip } from "./NotesColumn";
import { medKey } from "./format";

const FREQ: Record<number, string> = { 1: "once", 2: "twice", 3: "thrice", 4: "four" };

/** The prescription as it will be printed. It fills itself as the conversation is understood; every line is editable. */
export function RxColumn({ data, edit, locked, confirmed, flags, busy, sending, saving, attempted, reasons, onType, onReason, onFocus, onSend }: {
  data: DraftData; edit: (fn: (d: DraftData) => DraftData) => void; locked: boolean; confirmed: boolean; flags: RiskFlag[]; busy: boolean; sending: boolean; saving: boolean; attempted: boolean; reasons: Record<string, string>; onType: (key: string, text: string) => void;
  onReason: (key: string, reason: string) => void; onFocus: (s: number) => void; onSend: () => void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const owned = new Set(data.owned ?? []);
  const setMed = (i: number, rows: DraftMed[]) => edit((d) => ({ ...d, medicines: [...d.medicines.slice(0, i), ...rows, ...d.medicines.slice(i + 1)] }));
  const medFlags = (m: DraftMed) => {
    const k = medKey(m);
    return flags.filter((f) => f.kind === "medicine" && (f.subject === k || (f.other ?? "").toLowerCase() === k)).filter((f) => f.severity !== "info" || f.requires_reason);
  };
  return (
    <section className="flex h-full min-h-0 flex-col rounded-panel border-hair border-rule bg-surface p-panel">
      <div className="mb-12 flex items-center justify-between gap-8">
        <h2 className="m-0 font-disp text-h4">{t("rx.title")}</h2>
        <StateBadge state={confirmed ? "confirmed" : "draft"} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-4">
        {data.medicines.length === 0 && <p className="m-0 mb-12 font-sans text-caption text-dim-2">{t("lc.rx_empty")}</p>}
        <ul className="m-0 flex list-none flex-col gap-8 p-0">
          {data.medicines.map((m, i) => {
            const stop = m.action === "stop";
            const mine = medFlags(m);
            const isOpen = open.has(i) || (!m.name && !locked) || (attempted && !locked && (m.needs_review ?? []).some((x) => x !== "unknown drug"));
            const review = (m.needs_review ?? []).filter((x) => x !== "unknown drug");
            return (
              <li key={i} className={cn("rounded-lg border-hair p-12", stop ? "border-dim bg-ink-wash" : "border-rule")}>
                <div className="flex flex-wrap items-center gap-8">
                  <span className="font-sans text-body-s font-semibold">{m.name || t("lc.new_medicine")}</span>
                  {stop && <Badge tone="danger">{t("rx.action.stop")}</Badge>}
                  <span className="font-num text-caption text-dim-2">
                    {[m.dose_text, m.prn ? t("rx.freq.prn") : FREQ[m.times.length] ? t(`rx.freq.${FREQ[m.times.length]}`) : m.times.length ? m.times.join(" ") : null, m.ongoing ? t("rx.ongoing") : m.duration_days ? t("rx.days_short", { n: m.duration_days }) : null, m.food ? t(`rx.food.${m.food}`) : null].filter(Boolean).join(" · ")}
                  </span>
                  <span className="ml-auto flex items-center gap-8">
                    {owned.has(`medicines:${medKey(m)}`) && <Badge tone="neutral">{t("lc.yours")}</Badge>}
                    <SourceChip seqs={m.source_seqs} onFocus={onFocus} />
                    {!locked && <button type="button" aria-expanded={isOpen} aria-label={t("consult.edit_meds")} title={t("consult.edit_meds")} onClick={() => toggle(i)}
                      className="grid h-24 w-24 place-items-center rounded-pill border-panel border-rule text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"><Icon name={isOpen ? "chevronDown" : "chevronRight"} size={12} /></button>}
                  </span>
                </div>
                {m.instructions && !isOpen && <p className="m-0 mt-4 font-sans text-caption text-dim-2">{m.instructions}</p>}
                {review.length > 0 && !locked && (
                  <p className="m-0 mt-8 font-sans text-caption"><span className="mr-8 inline-block rounded-pill border-panel border-dashed border-dim px-8 py-2 font-num text-micro uppercase tracking-micro text-dim-2">{t("rx.needs_review")}</span>{review.map((x) => t(`rx.review.${x}`)).join(", ")}</p>)}
                {isOpen && !locked && (
                  <div className="mt-12 flex flex-col gap-12">
                    <MedicineEditor hideAdd meds={[m]} onChange={(rows) => { setMed(i, rows); if (rows.length === 0) setOpen(new Set()); }} />
                    <label className="flex flex-col gap-8"><SectionLabel>{t("lc.instructions")}</SectionLabel>
                      <Input className="py-8 text-body-s" value={m.instructions ?? ""} onChange={(e) => setMed(i, [{ ...m, instructions: e.target.value }])} /></label>
                  </div>)}
                {mine.length > 0 && <div className="mt-12 flex flex-col gap-8">{mine.map((f) => <FlagNote key={f.key} flag={f} busy={busy} reasons={reasons} onType={onType} onReason={locked ? undefined : onReason} />)}</div>}
              </li>);
          })}
        </ul>
        {!locked && <div className="mt-12"><Button variant="ghost" onClick={() => { edit((d) => ({ ...d, medicines: [...d.medicines, blankMed()] })); setOpen((o) => new Set(o).add(data.medicines.length)); }}>{t("rx.add_medicine")}</Button></div>}
        {(data.follow_up_days || !locked) && (
          <div className="mt-16 flex items-center gap-12 border-t border-rule pt-16">
            <SectionLabel>{t("consult.follow_up")}</SectionLabel>
            <Input aria-label={t("consult.follow_up")} className="w-[6rem] py-8 text-body-s" type="number" min={1} max={365} disabled={locked} value={data.follow_up_days ?? ""}
              onChange={(e) => edit((d) => ({ ...d, follow_up_days: e.target.value ? Number(e.target.value) : null }))} />
          </div>)}
      </div>
      {!locked && (
        <div className="mt-16 border-t border-rule pt-16">
          <Button className="w-full justify-center" disabled={sending || busy} onClick={onSend}>{sending ? t("lc.sending") : t("lc.confirm_send")}</Button>
          <p className="m-0 mt-8 min-h-[1.2em] text-center font-sans text-micro text-dim-2" aria-live="polite">{saving ? t("lc.saving") : ""}</p>
        </div>)}
    </section>
  );
}
