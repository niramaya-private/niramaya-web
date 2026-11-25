"use client";
import type { DraftMed } from "@/lib/types";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";

const FOODS = ["after_food", "before_food", "with_food", "empty_stomach"] as const;
const FREQ = [
  { key: "once", times: ["08:00"] }, { key: "twice", times: ["08:00", "20:00"] }, { key: "thrice", times: ["08:00", "14:00", "20:00"] },
  { key: "four", times: ["07:00", "12:00", "17:00", "22:00"] }, { key: "night", times: ["21:00"] },
] as const;
const QUICK_DAYS = [3, 5, 7, 10, 14, 30];
const cell = "h-9 w-full rounded-md border border-line bg-surface px-2 text-sm";

export const blankMed = (): DraftMed => ({ name: "", dose_text: "", times: ["08:00"], duration_days: 5, food: null, action: "start" });

function Chip({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" disabled={disabled} aria-pressed={on} onClick={onClick}
      className={`min-h-8 rounded-full border px-3 text-xs font-medium focus-visible:outline-2 disabled:opacity-60 ${on ? "border-neem-700 bg-neem-700 text-white" : "border-line bg-surface text-ink hover:bg-neem-50"}`}>
      {children}
    </button>
  );
}

const same = (a: string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** One card per medicine: what, how much, how often, for how long, with or without food. Every part is one tap to change. */
export function MedicineEditor({ meds, onChange, disabled }: { meds: DraftMed[]; onChange: (m: DraftMed[]) => void; disabled?: boolean }) {
  const { t } = useT();
  const set = (i: number, patch: Partial<DraftMed>) => onChange(meds.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <div className="space-y-3">
      {meds.map((m, i) => {
        const stop = m.action === "stop";
        return (
          <div key={i} className={`rounded-xl border p-3 ${stop ? "border-danger-bg bg-danger-bg/40" : "border-line"}`}>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-40 flex-1 text-xs text-muted">{t("rx.name")}
                <input className={cell} value={m.name} disabled={disabled} onChange={(e) => set(i, { name: e.target.value })} /></label>
              <label className="w-28 text-xs text-muted">{t("rx.dose")}
                <input className={cell} value={m.dose_text ?? ""} disabled={disabled} placeholder="500 mg" onChange={(e) => set(i, { dose_text: e.target.value })} /></label>
              <div className="flex gap-1" role="group" aria-label={t("rx.action")}>
                <Chip on={!stop} disabled={disabled} onClick={() => set(i, { action: "start" })}>{t("rx.action.start")}</Chip>
                <Chip on={stop} disabled={disabled} onClick={() => set(i, { action: "stop" })}>{t("rx.action.stop")}</Chip>
              </div>
              <Button type="button" variant="ghost" className="px-2" disabled={disabled} aria-label={t("rx.remove")} onClick={() => onChange(meds.filter((_, j) => j !== i))}>x</Button>
            </div>
            {!stop && (
              <div className="mt-3 space-y-2">
                <div><p className="mb-1 text-xs text-muted">{t("rx.how_often")}</p>
                  <div className="flex flex-wrap gap-1">{FREQ.map((f) => <Chip key={f.key} on={same(m.times, f.times)} disabled={disabled} onClick={() => set(i, { times: [...f.times] })}>{t(`rx.freq.${f.key}`)}</Chip>)}</div></div>
                <label className="block text-xs text-muted">{t("rx.custom_times")}
                  <input className={`${cell} mt-1 max-w-xs`} value={m.times.join(", ")} disabled={disabled} placeholder="08:00, 20:00"
                    onChange={(e) => set(i, { times: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
                <div><p className="mb-1 text-xs text-muted">{t("rx.how_long")}</p>
                  <div className="flex flex-wrap items-center gap-1">
                    {QUICK_DAYS.map((n) => <Chip key={n} on={m.duration_days === n} disabled={disabled} onClick={() => set(i, { duration_days: n })}>{t("rx.days_short", { n })}</Chip>)}
                    <input aria-label={t("rx.days")} className="ml-2 h-9 w-20 rounded-md border border-line bg-surface px-2 text-sm" type="number" min={1} max={365} value={m.duration_days ?? ""} disabled={disabled}
                      onChange={(e) => set(i, { duration_days: e.target.value ? Number(e.target.value) : null })} />
                  </div></div>
                <div><p className="mb-1 text-xs text-muted">{t("rx.food")}</p>
                  <div className="flex flex-wrap gap-1">{FOODS.map((f) => <Chip key={f} on={m.food === f} disabled={disabled} onClick={() => set(i, { food: m.food === f ? null : f })}>{t(`rx.food.${f}`)}</Chip>)}</div></div>
              </div>)}
            {(m.needs_review?.length ?? 0) > 0 && <p className="mt-2 text-xs text-draft">{t("rx.needs_review")}: {m.needs_review!.join(", ")}</p>}
          </div>
        );
      })}
      {!disabled && <Button type="button" variant="ghost" onClick={() => onChange([...meds, blankMed()])}>{t("rx.add_medicine")}</Button>}
    </div>
  );
}
