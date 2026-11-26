"use client";
import { useT } from "@/i18n";
import { fmtDate } from "@/lib/format";
import type { CareItem } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Bar, Helper, Panel, PanelHeader } from "@/components/app/primitives";

const KINDS = ["follow_up", "test", "advice"] as const;
const DONE = new Set(["done", "received"]);

/** The care plan as goals: progress on top, then follow ups, tests and advice with their dates and state. */
export function CarePlanTab({ care }: { care: CareItem[] }) {
  const { t, lang } = useT();
  if (care.length === 0) return <Panel><Helper>{t("chart.careplan_empty")}</Helper></Panel>;
  const done = care.filter((c) => DONE.has(c.status)).length;
  const pct = Math.round((done / care.length) * 100);
  return (
    <div className="flex flex-col gap-18">
      <Panel>
        <div className="flex items-baseline justify-between"><span className="font-sans text-body-s font-semibold text-ink">{t("pc.plan_progress", { done, total: care.length })}</span><span className="font-sans text-[24px] font-semibold leading-none text-ink">{pct}%</span></div>
        <Bar className="mt-10" percent={pct} fill="bg-pine-2" label={t("pc.plan_progress", { done, total: care.length })} />
      </Panel>
      {KINDS.map((k) => {
        const items = care.filter((c) => c.kind === k);
        if (!items.length) return null;
        return (
          <Panel key={k}>
            <PanelHeader title={t(`pc.kind.${k}`)} meta={items.length} />
            <ul className="m-0 list-none p-0">{items.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-12 border-b border-rule py-12 font-sans text-body-s last:border-b-0">
                <span className="min-w-0 truncate text-ink">{c.text}</span>
                <span className="flex flex-none items-center gap-10">{c.due_on && <span className="text-caption text-dim-2">{fmtDate(c.due_on, lang, { day: "numeric", month: "short", year: "numeric" })}</span>}<Badge tone={DONE.has(c.status) ? "confirmed" : "draft"}>{c.status}</Badge></span>
              </li>))}</ul>
          </Panel>);
      })}
    </div>
  );
}
