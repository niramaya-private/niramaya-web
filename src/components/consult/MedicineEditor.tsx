"use client";
import type { DraftMed } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { Button } from "@/components/ui";
import { Field } from "@/components/app/form";
import { Input } from "@/components/shadcn/input";
import { SectionLabel } from "@/components/app/primitives";

const FOODS = ["after_food", "before_food", "with_food", "empty_stomach"] as const;
const FREQ = [
  { key: "once", times: ["08:00"] }, { key: "twice", times: ["08:00", "20:00"] }, { key: "thrice", times: ["08:00", "14:00", "20:00"] },
  { key: "four", times: ["07:00", "12:00", "17:00", "22:00"] }, { key: "night", times: ["21:00"] },
] as const;
const QUICK_DAYS = [3, 5, 7, 10, 14, 30];
const cell = "py-8 pl-16 pr-16 text-body-s";

export const blankMed = (): DraftMed => ({ name: "", dose_text: "", times: ["08:00"], duration_days: 5, food: null, action: "start" });

/** A toggle in the shape of a pill: selected is a solid ink fill, the rest are outlines. */
function Chip({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" disabled={disabled} aria-pressed={on} onClick={onClick}
      className={cn("rounded-pill border-panel border-ink px-16 py-8 font-sans text-caption font-semibold transition-colors duration-hover ease-out disabled:cursor-default disabled:opacity-60",
        on ? "bg-ink text-bg" : "bg-transparent text-ink hover:bg-ink-wash")}>
      {children}
    </button>
  );
}

const need = (m: DraftMed) => new Set(m.needs_review ?? []);
const same = (a: string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** One panel per medicine: what, how much, how often, for how long, with or without food. Every part is one tap to change. */
export function MedicineEditor({ meds, onChange, disabled, hideAdd }: { meds: DraftMed[]; onChange: (m: DraftMed[]) => void; disabled?: boolean; hideAdd?: boolean }) {
  const { t } = useT();
  const set = (i: number, patch: Partial<DraftMed>) => onChange(meds.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <div className="flex flex-col gap-16">
      {meds.map((m, i) => {
        const stop = m.action === "stop";
        return (
          <div key={i} className={cn("rounded-panel border-hair p-16", stop ? "border-dim bg-ink-wash" : "border-rule")}>
            <div className="flex flex-wrap items-end gap-12">
              <Field id={`med-name-${i}`} label={t("rx.name")} className="min-w-[10rem] flex-1">
                <Input id={`med-name-${i}`} className={cell} value={m.name} disabled={disabled} onChange={(e) => set(i, { name: e.target.value })} />
              </Field>
              <Field id={`med-dose-${i}`} label={t("rx.dose")} className="w-[8rem]" error={need(m).has("dose") ? t("rx.review.dose_missing") : undefined}>
                <Input id={`med-dose-${i}`} className={cell} value={m.dose_text ?? ""} disabled={disabled} placeholder={t("rx.dose_ph")} onChange={(e) => set(i, { dose_text: e.target.value })} />
              </Field>
              <div className="flex gap-8 pb-2" role="group" aria-label={t("rx.action")}>
                <Chip on={!stop} disabled={disabled} onClick={() => set(i, { action: "start" })}>{t("rx.action.start")}</Chip>
                <Chip on={stop} disabled={disabled} onClick={() => set(i, { action: "stop" })}>{t("rx.action.stop")}</Chip>
              </div>
              <button type="button" disabled={disabled} aria-label={t("rx.remove")} title={t("rx.remove")} onClick={() => onChange(meds.filter((_, j) => j !== i))}
                className="mb-2 grid h-32 w-32 flex-none place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash disabled:cursor-default disabled:opacity-60">
                <Icon name="close" size={14} />
              </button>
            </div>
            {!stop && (
              <div className="mt-16 flex flex-col gap-16">
                <div><SectionLabel className="mb-8">{t("rx.how_often")}</SectionLabel>
                  <div className="flex flex-wrap gap-8">{FREQ.map((f) => <Chip key={f.key} on={same(m.times, f.times)} disabled={disabled} onClick={() => set(i, { times: [...f.times] })}>{t(`rx.freq.${f.key}`)}</Chip>)}</div></div>
                <Field id={`med-times-${i}`} label={t("rx.custom_times")} className="max-w-[20rem]">
                  <Input id={`med-times-${i}`} className={cell} value={m.times.join(", ")} disabled={disabled} placeholder="08:00, 20:00"
                    onChange={(e) => { const times = e.target.value.split(",").map((x) => x.trim()).filter(Boolean); set(i, { times, prn: times.length ? false : m.prn }); }} />
                </Field>
                <div><SectionLabel className="mb-8">{t("rx.how_long")}</SectionLabel>
                  <div className="flex flex-wrap items-center gap-8">
                    {QUICK_DAYS.map((n) => <Chip key={n} on={!m.ongoing && m.duration_days === n} disabled={disabled} onClick={() => set(i, { duration_days: n, ongoing: false })}>{t("rx.days_short", { n })}</Chip>)}
                    <Chip on={!!m.ongoing} disabled={disabled} onClick={() => set(i, { duration_days: null, ongoing: true })}>{t("rx.ongoing")}</Chip>
                    <Input aria-label={t("rx.days")} className={cn(cell, "ml-8 w-[5.5rem]")} type="number" min={1} max={365} value={m.duration_days ?? ""} disabled={disabled}
                      onChange={(e) => set(i, { duration_days: e.target.value ? Number(e.target.value) : null, ongoing: e.target.value ? false : m.ongoing })} />
                  </div></div>
                <div><SectionLabel className="mb-8">{t("rx.food")}</SectionLabel>
                  <div className="flex flex-wrap gap-8">{FOODS.map((f) => <Chip key={f} on={m.food === f} disabled={disabled} onClick={() => set(i, { food: m.food === f ? null : f })}>{t(`rx.food.${f}`)}</Chip>)}</div></div>
              </div>)}
            {(m.needs_review?.length ?? 0) > 0 && <p className="m-0 mt-12 font-sans text-caption text-ink"><span className="mr-8 inline-block rounded-pill border-panel border-dashed border-dim px-8 py-2 font-num text-micro uppercase tracking-micro">{t("rx.needs_review")}</span>{m.needs_review!.join(", ")}</p>}
          </div>
        );
      })}
      {!disabled && !hideAdd && <div><Button type="button" variant="ghost" onClick={() => onChange([...meds, blankMed()])}>{t("rx.add_medicine")}</Button></div>}
    </div>
  );
}
