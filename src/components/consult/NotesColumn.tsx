"use client";
import { useRef } from "react";
import type { DraftData, RiskFlag } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Badge, Button, StateBadge } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Icon } from "@/components/app/icons";
import { SectionLabel } from "@/components/app/primitives";
import { FlagChip, FlagNote } from "./FlagChip";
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
  const hasMeta = owned || (seqs?.length ?? 0) > 0;
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-start gap-4">
        <textarea aria-label={label} rows={1} disabled={locked} value={value} onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
          className="min-h-[2rem] min-w-0 flex-1 resize-none rounded-lg border-hair border-dashed border-dim bg-transparent px-8 py-4 font-sans text-body-s leading-snug text-ink [field-sizing:content] focus:border-solid focus:border-ink disabled:border-solid disabled:border-rule disabled:bg-ink-wash disabled:opacity-100" />
        {!locked && (
          <button type="button" aria-label={t("lc.remove")} title={t("lc.remove")} onClick={onRemove}
            className="mt-4 grid h-24 w-24 flex-none place-items-center rounded-pill border-panel border-rule text-dim-2 transition-colors duration-hover ease-out hover:bg-ink-wash hover:text-ink"><Icon name="close" size={12} /></button>)}
      </div>
      {hasMeta && <span className="flex flex-wrap items-center gap-4 pl-4">
        {owned && <Badge tone="neutral">{t("lc.yours")}</Badge>}
        <SourceChip seqs={seqs} onFocus={onFocus} />
      </span>}
    </li>
  );
}

function AddRow({ label, onAdd }: { label: string; onAdd: (v: string) => void }) {
  const { t } = useT();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget.elements.namedItem("v") as HTMLInputElement; if (el.value.trim()) { onAdd(el.value.trim()); el.value = ""; } }}>
      <Input name="v" aria-label={`${t("lc.add")}: ${label}`} placeholder={`${t("lc.add")} …`} className="min-h-32 px-12 py-4 text-caption" />
    </form>
  );
}

/** One notes section: a quiet label, a dash while nothing was heard, then the items. */
function Sec({ label, empty, children }: { label: string; empty: boolean; children: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="mb-16 flex min-w-0 break-inside-avoid flex-col gap-4">
      <div className="flex items-baseline gap-8">
        <SectionLabel className="font-semibold text-ink">{label}</SectionLabel>
        {empty && <span aria-label={t("lc.sec_empty")} title={t("lc.sec_empty")} className="font-num text-caption text-dim-2">{"\u2014"}</span>}
      </div>
      {children}
    </div>
  );
}

/** The live draft notes: a dense grid of sections that fits the pane, with the pane scrolling inside itself and never the page. */
export function NotesColumn({ data, edit, locked, confirmed, flags, busy, onFocus, onRefresh }: {
  data: DraftData; edit: (fn: (d: DraftData) => DraftData) => void; locked: boolean; confirmed: boolean; flags: RiskFlag[];
  busy: boolean; onFocus: (s: number) => void; onRefresh: () => void;
}) {
  const { t } = useT();
  const owned = new Set(data.owned ?? []);
  const src = data.sources ?? {};
  const set = (s: TextSection, fn: (xs: string[]) => string[]) => edit((d) => ({ ...d, [s]: fn(d[s] ?? []) }));
  const procs = data.procedures ?? [];
  return (
    <section aria-label={t("lc.notes")} className="flex h-full min-h-0 flex-col rounded-panel border-hair border-rule bg-surface">
      <div className="flex flex-none items-center justify-between gap-8 border-b border-rule px-16 py-8">
        <h2 className="m-0 font-disp text-h4">{t("lc.notes")}</h2>
        <span className="flex flex-wrap items-center gap-8">
          <StateBadge state={confirmed ? "confirmed" : "draft"} />
          {!locked && <Button variant="ghost" size="xs" disabled={busy} onClick={onRefresh}><Icon name="refresh" size={13} />{t("lc.refresh")}</Button>}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-16">
        {(data.notices ?? []).length > 0 && (
          <ul className="m-0 mb-12 flex list-none flex-col gap-4 p-0">
            {(data.notices ?? []).map((n) => <li key={n} className="flex items-start gap-8 font-sans text-caption text-dim-2"><Icon name="info" size={12} className="mt-2" />{t(`lc.notice.${n}`)}</li>)}
          </ul>)}
        <div className="columns-[10.5rem] gap-x-16">
          {SECTIONS.map((s) => (
            <Sec key={s} label={t(`lc.sec.${s}`)} empty={(data[s] ?? []).length === 0}>
              <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {(data[s] ?? []).map((x, i) => (
                  <ItemRow key={i} value={x} seqs={src[s]?.[ikey(x)]} owned={owned.has(`${s}:${ikey(x)}`)} locked={locked} label={t(`lc.sec.${s}`)}
                    onChange={(v) => set(s, (xs) => xs.map((y, j) => (j === i ? v : y)))} onRemove={() => set(s, (xs) => xs.filter((_, j) => j !== i))} onFocus={onFocus} />))}
              </ul>
              {!locked && <AddRow label={t(`lc.sec.${s}`)} onAdd={(v) => set(s, (xs) => [...xs, v])} />}
            </Sec>))}
          <Sec label={t("lc.sec.procedures")} empty={procs.length === 0}>
            <ul className="m-0 flex list-none flex-col gap-8 p-0">
              {procs.map((p, i) => {
                const mine = flags.filter((f) => f.kind === "procedure" && f.subject === (p.procedure_id ?? ikey(p.name)));
                const shown = mine.filter((f) => f.severity !== "info");
                return (
                  <li key={`${p.procedure_id}-${i}`} className="rounded-lg border-hair border-rule p-8">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="min-w-0 break-words font-sans text-body-s font-semibold">{p.name}</span>
                      {p.matched ? <Badge tone="confirmed"><Icon name="check" size={10} />{t("lc.in_catalogue")}</Badge> : <FlagChip flag={{ severity: "not_checked", title: "" }} compact />}
                      {p.procedure_id && <span className="font-num text-micro text-dim-2">{p.procedure_id}</span>}
                      <SourceChip seqs={src.procedures?.[p.procedure_id ?? ikey(p.name)]} onFocus={onFocus} />
                      {!locked && <button type="button" aria-label={t("lc.remove")} onClick={() => edit((d) => ({ ...d, procedures: (d.procedures ?? []).filter((_, j) => j !== i) }))}
                        className="ml-auto grid h-24 w-24 place-items-center rounded-pill border-panel border-rule text-dim-2 hover:bg-ink-wash hover:text-ink"><Icon name="close" size={11} /></button>}
                    </div>
                    {!p.matched && <p className="m-0 mt-4 font-sans text-caption text-dim-2">{t("lc.proc_unknown")}</p>}
                    {p.matched && mine.length === 0 && <p className="m-0 mt-4 font-sans text-caption text-dim-2">{t("lc.proc_nothing")}</p>}
                    <div className="mt-4 flex flex-col gap-8">{shown.map((f) => <FlagNote key={f.key} flag={f} />)}</div>
                    {mine.length > shown.length && <p className="m-0 mt-4 font-sans text-caption text-dim-2">{t("lc.info_more", { n: mine.length - shown.length })}</p>}
                  </li>);
              })}
            </ul>
          </Sec>
          <Sec label={t("consult.follow_up")} empty={data.follow_up_days == null}>
            <div className="flex items-center gap-8">
              <Input aria-label={t("consult.follow_up")} className="min-h-32 w-[6rem] px-12 py-4 text-body-s" type="number" min={1} max={365} disabled={locked} value={data.follow_up_days ?? ""}
                onChange={(e) => edit((d) => ({ ...d, follow_up_days: e.target.value ? Number(e.target.value) : null }))} />
              <SourceChip seqs={src.follow_up?.follow_up} onFocus={onFocus} />
            </div>
          </Sec>
        </div>
      </div>
    </section>
  );
}
