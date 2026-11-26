"use client";
import { useMemo, useRef, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Icon } from "@/components/app/icons";
import { SidePanel } from "@/components/app/primitives";
import type { Source } from "@/components/agent/parts";

export interface Conv { id: string; updated_at: string; preview: string; messages: { role: string; content: string; sources?: Source[] }[] }

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

type Kind = "safety" | "interaction" | "brief" | "rules" | "general";
/** What a chat was about, from the tools its answers used and the words of the question: never from the answer text. */
function kindOf(c: Conv): Kind {
  const kinds = new Set(c.messages.flatMap((m) => (m.sources ?? []).map((s) => s.kind ?? s.type ?? "")));
  if (kinds.has("safety")) return "safety";
  if (/interact/i.test(c.preview)) return "interaction";
  if (kinds.has("record")) return "brief";
  if (kinds.has("kb") || kinds.has("case") || kinds.has("knowledge") || kinds.has("rule")) return "rules";
  return "general";
}
const KIND_STYLE: Record<Kind, string> = {
  safety: "sev-check",
  interaction: "border-line bg-ink-wash text-ink",
  brief: "border-transparent bg-hero-field text-pine",
  rules: "border-transparent bg-mint-soft text-pine",
  general: "border-transparent bg-ink-wash text-dim-2",
};

/** The first meaningful clause of an answer, without the boilerplate the planner puts in front of it. Empty when it adds nothing. */
function snippet(c: Conv): string {
  let a = c.messages.find((m) => m.role === "assistant")?.content ?? "";
  a = a.replace(/^Rule findings, quoted as written by the rules:\s*/i, "")
    .replace(/^From your (knowledge base|earlier consults[^:]*)[,:]?\s*(your )?(rule|protocol|note)?\s*("[^"]*")?:?\s*/i, "")
    .replace(/\[\d+\]/g, "").trim();
  const clause = a.split(/(?<=[.:;])\s/)[0]?.trim() ?? "";
  if (clause.length < 12 || clause.toLowerCase() === c.preview.toLowerCase()) return "";
  return clause.length > 90 ? `${clause.slice(0, 88)}…` : clause;
}

/** Earlier chats in a floating sheet: grouped by day, searchable, arrow keys move, Enter opens, delete shows on hover and focus. */
export function HistoryPanel({ open, onClose, items, activeId, onOpen, onDelete, onNew, triggerRef }: {
  open: boolean; onClose: () => void; items: Conv[]; activeId: string | null; onOpen: (c: Conv) => void; onDelete: (c: Conv) => void; onNew: () => void; triggerRef: React.RefObject<HTMLElement | null>;
}) {
  const { t, lang } = useT();
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const shown = items.filter((c) => !needle || c.preview.toLowerCase().includes(needle) || c.messages.some((m) => m.content.toLowerCase().includes(needle)));
    const today = startOfDay(new Date());
    const out: { key: string; rows: Conv[] }[] = [
      { key: "assistant.history.today", rows: [] }, { key: "assistant.history.yesterday", rows: [] },
      { key: "assistant.history.week", rows: [] }, { key: "assistant.history.earlier", rows: [] },
    ];
    for (const c of shown) {
      const d0 = startOfDay(new Date(c.updated_at));
      out[d0 >= today ? 0 : d0 >= today - DAY ? 1 : d0 >= today - 6 * DAY ? 2 : 3].rows.push(c);
    }
    return out.filter((g) => g.rows.length);
  }, [items, q]);

  const when = (iso: string) => {
    const d = new Date(iso);
    return startOfDay(d) >= startOfDay(new Date()) ? d.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString(lang, { day: "numeric", month: "short" });
  };

  // Up and down move between the search field and the rows.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const els = Array.from(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? []);
    const at = els.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? at + 1 : at - 1;
    if (e.key === "ArrowUp" && at <= 0) { search.current?.focus(); e.preventDefault(); return; }
    if (els[next]) { els[next].focus(); e.preventDefault(); }
  };

  return (
    <SidePanel open={open} onClose={() => { setQ(""); onClose(); }} side="left" width={380} title={t("assistant.chats")} triggerRef={triggerRef} initialFocus={() => search.current}
      actions={<button type="button" onClick={() => { onNew(); onClose(); }} className="inline-flex items-center gap-6 rounded-pill bg-ink px-14 py-6 font-sans text-caption font-semibold text-bg transition-colors duration-hover ease-out hover:bg-pine"><Icon name="plus" size={13} />{t("assistant.new_chat")}</button>}
      footer={<p className="m-0 flex-1 text-left font-sans text-caption text-dim-2">{t("assistant.history.private")}</p>}>
      <div onKeyDown={onKeyDown} className="flex h-full flex-col">
        <div className="flex-none px-18 pb-8 pt-2">
          <label className="relative block">
            <span className="sr-only">{t("assistant.history.search")}</span>
            <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
            <input ref={search} type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("assistant.history.search")}
              className="w-full rounded-pill border-hair border-line bg-bg py-8 pl-[40px] pr-[38px] font-sans text-body-s text-ink placeholder:text-dim focus-visible:border-pine-2" />
            {q && <button type="button" onClick={() => { setQ(""); search.current?.focus(); }} aria-label={t("assistant.history.clear")} className="absolute right-6 top-1/2 grid h-[26px] w-[26px] -translate-y-1/2 place-items-center rounded-pill bg-transparent text-dim-2 hover:bg-ink-wash hover:text-ink"><Icon name="close" size={12} /></button>}
          </label>
        </div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center px-22 py-44 text-center">
              <Nirmaya state="idle" size={64} />
              <p className="m-0 mt-10 font-sans text-body-s text-dim-2">{items.length === 0 ? t("assistant.history.empty") : t("assistant.history.none_match")}</p>
            </div>
          ) : groups.map((g) => (
            <section key={g.key}>
              <h3 className="sticky top-0 z-[1] m-0 bg-surface px-22 pb-4 pt-12 font-sans text-caption font-semibold text-dim-2">{t(g.key)}</h3>
              <ul className="m-0 list-none p-0">
                {g.rows.map((c) => {
                  const kind = kindOf(c), sn = snippet(c), active = c.id === activeId;
                  return (
                    <li key={c.id} className="group relative">
                      <button type="button" data-row onClick={() => { onOpen(c); setQ(""); onClose(); }} aria-current={active ? "true" : undefined}
                        className={cn("relative block h-[60px] w-full overflow-hidden bg-transparent px-22 py-8 text-left transition-colors duration-hover ease-out hover:bg-[color-mix(in_srgb,var(--mint)_12%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--mint)_12%,transparent)]", active && "bg-[color-mix(in_srgb,var(--mint)_22%,transparent)]")}>
                        {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-pine-2" />}
                        <span className="block truncate font-sans text-body-s font-semibold leading-[1.3] text-ink">{c.preview}</span>
                        <span className="mt-2 flex items-center gap-8 overflow-hidden font-sans text-caption text-dim-2">
                          <span className="flex-none">{when(c.updated_at)}</span>
                          <span className={cn("flex-none rounded-pill border-hair px-8 py-[1px] text-[12px] font-medium", KIND_STYLE[kind])}>{t(`assistant.kind.${kind}`)}</span>
                          {sn && <span className="min-w-0 truncate">{sn}</span>}
                        </span>
                      </button>
                      <button type="button" onClick={() => onDelete(c)} aria-label={t("assistant.history.delete", { name: c.preview })}
                        className="absolute right-14 top-1/2 grid h-[30px] w-[30px] -translate-y-1/2 place-items-center rounded-pill bg-surface text-dim-2 opacity-0 shadow-[0_1px_4px_rgb(4_33_29/0.15)] transition-[opacity,color] duration-hover ease-out hover:text-alert focus-visible:opacity-100 group-hover:opacity-100">
                        <Icon name="close" size={13} />
                      </button>
                    </li>);
                })}
              </ul>
            </section>))}
        </div>
      </div>
    </SidePanel>
  );
}
