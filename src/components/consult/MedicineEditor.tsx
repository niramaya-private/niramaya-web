"use client";
import type { DraftMed } from "@/lib/types";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";

const FOODS = ["", "after_food", "before_food", "with_food", "empty_stomach"] as const;
const cell = "h-9 w-full rounded-md border border-line bg-white px-2 text-sm";

export const blankMed = (): DraftMed => ({ name: "", dose_text: "", times: ["08:00"], duration_days: 5, food: null, action: "start" });

export function MedicineEditor({ meds, onChange, disabled }: { meds: DraftMed[]; onChange: (m: DraftMed[]) => void; disabled?: boolean }) {
  const { t } = useT();
  const set = (i: number, patch: Partial<DraftMed>) => onChange(meds.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <div className="space-y-2">
      {meds.map((m, i) => (
        <div key={i} className={`grid grid-cols-12 items-end gap-2 rounded-lg border p-2 ${m.action === "stop" ? "border-danger-bg bg-danger-bg/40" : "border-line"}`}>
          <label className="col-span-4 text-xs text-muted">{t("rx.name")}
            <input className={cell} value={m.name} disabled={disabled} onChange={(e) => set(i, { name: e.target.value })} /></label>
          <label className="col-span-2 text-xs text-muted">{t("rx.dose")}
            <input className={cell} value={m.dose_text ?? ""} disabled={disabled} placeholder="500 mg" onChange={(e) => set(i, { dose_text: e.target.value })} /></label>
          <label className="col-span-3 text-xs text-muted">{t("rx.times")}
            <input className={cell} value={m.times.join(", ")} disabled={disabled} placeholder="08:00, 20:00"
              onChange={(e) => set(i, { times: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
          <label className="col-span-2 text-xs text-muted">{t("rx.days")}
            <input className={cell} type="number" min={1} max={365} value={m.duration_days ?? ""} disabled={disabled}
              onChange={(e) => set(i, { duration_days: e.target.value ? Number(e.target.value) : null })} /></label>
          <Button type="button" variant="ghost" className="col-span-1 px-0" disabled={disabled} aria-label={t("rx.remove")} onClick={() => onChange(meds.filter((_, j) => j !== i))}>x</Button>
          <label className="col-span-6 text-xs text-muted">{t("rx.food")}
            <select className={cell} value={m.food ?? ""} disabled={disabled} onChange={(e) => set(i, { food: (e.target.value || null) as DraftMed["food"] })}>
              {FOODS.map((f) => <option key={f} value={f}>{f ? t(`rx.food.${f}`) : "-"}</option>)}</select></label>
          <label className="col-span-6 text-xs text-muted">{t("rx.action")}
            <select className={cell} value={m.action} disabled={disabled} onChange={(e) => set(i, { action: e.target.value as "start" | "stop" })}>
              <option value="start">{t("rx.action.start")}</option><option value="stop">{t("rx.action.stop")}</option></select></label>
          {(m.needs_review?.length ?? 0) > 0 && <p className="col-span-12 text-xs text-draft">{t("rx.needs_review")}: {m.needs_review!.join(", ")}</p>}
        </div>
      ))}
      {!disabled && <Button type="button" variant="ghost" onClick={() => onChange([...meds, blankMed()])}>{t("rx.add_medicine")}</Button>}
    </div>
  );
}
