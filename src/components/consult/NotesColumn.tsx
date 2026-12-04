"use client";
import { useRef } from "react";
import type { DraftData, HistoryGlanceData, RiskFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { SectionLabel } from "@/components/app/primitives";
import { FlagChip, FlagNote } from "./FlagChip";
import { HistoryGlance } from "./HistoryGlance";
import { ikey } from "./format";

type TextSection = "complaints" | "history" | "examination" | "diagnosis" | "advice" | "tests";
const SECTIONS: TextSection[] = ["complaints", "history", "examination", "diagnosis", "advice", "tests"];

/** The transcript lines an item came from. Click to see them. Items the doctor wrote carry none. */
export function SourceChip({ seqs, onFocus }: { seqs: number[] | undefined; onFocus: (seq: number) => void }) {
  const { t } = useT();
  const i = useRef(0);
  if (!seqs || seqs.length === 0) return null;
  return (
    <button type="button" onClick={() => { onFocus(seqs[i.current % seqs.length]); i.current += 1; }} title={t("lc.source_title")}
      className="inline-flex flex-none items-center gap-4 rounded-pill border-panel border-rule px-8 py-2 font-num text-micro uppercase tracking-micro text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink">
      <Icon name="speaker" size={10} />{t("lc.line")} {seqs.join(", ")}
    </button>
  );
}

function ItemRow({ value, seqs, owned, locked, label, onChange, onRemove, onFocus }: {
  value: string; seqs?: number[]; owned: boolean; locked: boolean; label: string; onChange: (v: string) => void; onRemove: () => void; onFocus: (s: number) => void;
}) {
  const { t } = useT();
  return (
    <li className="flex items-start gap-8">
      <textarea aria-label={label} rows={1} disabled={locked} value={value} onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
        className="min-h-[2.25rem] min-w-0 flex-1 resize-none rounded-lg border-hair border-dashed border-dim bg-transparent px-12 py-8 font-sans text-body-s leading-snug text-ink [field-sizing:content] focus:border-solid focus:border-ink disabled:border-solid disabled:border-rule disabled:bg-ink-wash disabled:opacity-100" />
      <span className="mt-8 flex flex-none items-center gap-8">
        {owned && <Badge tone="neutral">{t("lc.yours")}</Badge>}
        <SourceChip seqs={seqs} onFocus={onFocus} />
      </span>
      {!locked && (
        <button type="button" aria-label={t("lc.remove")} title={t("lc.remove")} onClick={onRemove}
          className="mt-4 grid h-24 w-24 flex-none place-items-center rounded-pill border-panel border-rule text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"><Icon name="close" size={12} /></button>)}
    </li>
  );
}

function AddRow({ label, onAdd }: { label: string; onAdd: (v: string) => void }) {
  const { t } = useT();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget.elements.namedItem("v") as HTMLInputElement; if (el.value.trim()) { onAdd(el.value.trim()); el.value = ""; } }}>
      <Input name="v" aria-label={`${t("lc.add")}: ${label}`} placeholder={`${t("lc.add")} …`} className="py-8 text-caption" />
    </form>
  );
}

export function NotesColumn({ data, edit, locked, confirmed, flags, history, busy, saving, updating, onFocus, onRefresh }: {
  data: DraftData; edit: (fn: (d: DraftData) => DraftData) => void; locked: boolean; confirmed: boolean; flags: RiskFlag[]; history: HistoryGlanceData | null;
  busy: boolean; saving: boolean; updating: boolean; onFocus: (s: number) => void; onRefresh: () => void;
}) {
  const { t } = useT();
  const owned = new Set(data.owned ?? []);
  const src = data.sources ?? {};
  const empty = SECTIONS.every((s) => (data[s] ?? []).length === 0) && data.medicines.length === 0 && !(data.procedures ?? []).length;
  const set = (s: TextSection, fn: (xs: string[]) => string[]) => edit((d) => ({ ...d, [s]: fn(d[s] ?? []) }));
  return (
    <div className="flex min-h-0 flex-col">
      <HistoryGlance h={history} />
      <section className="p-panel">
        <div className="mb-12 flex flex-wrap items-center justify-between gap-8">
          <h2 className="m-0 font-disp text-h4">{t("lc.notes")}</h2>
          <span className="flex flex-wrap items-center gap-8">
            <span className="font-sans text-caption text-dim-2" aria-live="polite">{updating ? t("lc.updating") : saving ? t("lc.saving") : ""}</span>
            {data.engine && <Badge>{t("consult.engine", { engine: data.engine })}</Badge>}
            <StateBadge state={confirmed ? "confirmed" : "draft"} />
            {!locked && <Button variant="ghost" disabled={busy} onClick={onRefresh}><Icon name="refresh" size={13} />{t("lc.refresh")}</Button>}
          </span>
        </div>
        {(data.notices ?? []).length > 0 && (
          <ul className="m-0 mb-12 flex list-none flex-col gap-4 p-0">
            {(data.notices ?? []).map((n) => <li key={n} className="flex items-start gap-6 font-sans text-caption text-dim-2"><Icon name="info" size={12} className="mt-2" />{t(`lc.notice.${n}`)}</li>)}
          </ul>)}
        {empty && <p className="m-0 mb-12 font-sans text-caption text-dim-2">{t("lc.notes_empty")}</p>}
        <div className="flex flex-col gap-16">
          {SECTIONS.map((s) => (
            <div key={s}>
              <SectionLabel className="mb-8">{t(`lc.sec.${s}`)}</SectionLabel>
              <ul className="m-0 flex list-none flex-col gap-8 p-0">
                {(data[s] ?? []).map((x, i) => (
                  <ItemRow key={i} value={x} seqs={src[s]?.[ikey(x)]} owned={owned.has(`${s}:${ikey(x)}`)} locked={locked} label={t(`lc.sec.${s}`)}
                    onChange={(v) => set(s, (xs) => xs.map((y, j) => (j === i ? v : y)))} onRemove={() => set(s, (xs) => xs.filter((_, j) => j !== i))} onFocus={onFocus} />))}
              </ul>
              {!locked && <div className="mt-8"><AddRow label={t(`lc.sec.${s}`)} onAdd={(v) => set(s, (xs) => [...xs, v])} /></div>}
            </div>))}
          <div>
            <SectionLabel className="mb-8">{t("lc.sec.procedures")}</SectionLabel>
            <ul className="m-0 flex list-none flex-col gap-8 p-0">
              {(data.procedures ?? []).map((p, i) => {
                const mine = flags.filter((f) => f.kind === "procedure" && f.subject === (p.procedure_id ?? ikey(p.name)));
                const shown = mine.filter((f) => f.severity !== "info");
                return (
                  <li key={`${p.procedure_id}-${i}`} className="rounded-lg border-hair border-rule p-12">
                    <div className="flex flex-wrap items-center gap-8">
                      <span className="font-sans text-body-s font-semibold">{p.name}</span>
                      {p.matched ? <Badge tone="confirmed"><Icon name="check" size={10} />{t("lc.in_catalogue")}</Badge> : <FlagChip flag={{ severity: "not_checked", title: "" }} compact />}
                      {p.procedure_id && <span className="font-num text-micro text-dim-2">{p.procedure_id}</span>}
                      <SourceChip seqs={src.procedures?.[p.procedure_id ?? ikey(p.name)]} onFocus={onFocus} />
                      {!locked && <button type="button" aria-label={t("lc.remove")} onClick={() => edit((d) => ({ ...d, procedures: (d.procedures ?? []).filter((_, j) => j !== i) }))}
                        className="ml-auto grid h-24 w-24 place-items-center rounded-pill border-panel border-rule text-dim-2 hover:bg-ink-wash hover:text-ink"><Icon name="close" size={11} /></button>}
                    </div>
                    {!p.matched && <p className="m-0 mt-8 font-sans text-caption text-dim-2">{t("lc.proc_unknown")}</p>}
                    {p.matched && mine.length === 0 && <p className="m-0 mt-8 font-sans text-caption text-dim-2">{t("lc.proc_nothing")}</p>}
                    <div className="mt-8 flex flex-col gap-8">{shown.map((f) => <FlagNote key={f.key} flag={f} />)}</div>
                    {mine.length > shown.length && <p className="m-0 mt-8 font-sans text-caption text-dim-2">{t("lc.info_more", { n: mine.length - shown.length })}</p>}
                  </li>);
              })}
            </ul>
            {(data.procedures ?? []).length === 0 && <p className={cn("m-0 font-sans text-caption text-dim-2")}>{t("lc.proc_none")}</p>}
          </div>
          <div className="flex items-center gap-12">
            <SectionLabel>{t("consult.follow_up")}</SectionLabel>
            <Input aria-label={t("consult.follow_up")} className="w-[6rem] py-8 text-body-s" type="number" min={1} max={365} disabled={locked} value={data.follow_up_days ?? ""}
              onChange={(e) => edit((d) => ({ ...d, follow_up_days: e.target.value ? Number(e.target.value) : null }))} />
            <SourceChip seqs={src.follow_up?.follow_up} onFocus={onFocus} />
          </div>
        </div>
      </section>
    </div>
  );
}
