"use client";
import { useMemo, useState } from "react";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { SidePanel } from "@/components/app/primitives";

export interface Conv { id: string; updated_at: string; preview: string; messages: { role: string; content: string }[] }

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Earlier chats in a panel from the left: grouped by day, searchable, one click to reopen, a delete with Undo. */
export function HistoryPanel({ open, onClose, items, onOpen, onDelete, triggerRef }: {
  open: boolean; onClose: () => void; items: Conv[]; onOpen: (c: Conv) => void; onDelete: (c: Conv) => void; triggerRef: React.RefObject<HTMLElement | null>;
}) {
  const { t, lang } = useT();
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const shown = items.filter((c) => !needle || c.preview.toLowerCase().includes(needle) || c.messages.some((m) => m.content.toLowerCase().includes(needle)));
    const today = startOfDay(new Date());
    const out: { key: string; rows: Conv[] }[] = [{ key: "assistant.history.today", rows: [] }, { key: "assistant.history.yesterday", rows: [] }, { key: "assistant.history.earlier", rows: [] }];
    for (const c of shown) {
      const t0 = startOfDay(new Date(c.updated_at));
      out[t0 >= today ? 0 : t0 >= today - DAY ? 1 : 2].rows.push(c);
    }
    return out.filter((g) => g.rows.length);
  }, [items, q]);

  const when = (iso: string) => {
    const d = new Date(iso);
    return startOfDay(d) >= startOfDay(new Date()) ? d.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString(lang, { day: "numeric", month: "short" });
  };

  return (
    <SidePanel open={open} onClose={onClose} side="left" width={360} title={t("assistant.history")} triggerRef={triggerRef}>
      <div className="px-22 pb-12 pt-[16px]">
        <label className="relative block">
          <span className="sr-only">{t("assistant.history.search")}</span>
          <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("assistant.history.search")}
            className="w-full rounded-pill border-hair border-line bg-bg py-8 pl-[40px] pr-14 font-sans text-body-s text-ink placeholder:text-dim focus-visible:border-pine-2" />
        </label>
      </div>
      {groups.length === 0 ? (
        <p className="m-0 px-22 py-22 font-sans text-body-s text-dim-2">{items.length === 0 ? t("assistant.history.empty") : t("assistant.history.none_match")}</p>
      ) : groups.map((g) => (
        <section key={g.key} className="pb-8">
          <h3 className="m-0 px-22 pb-4 pt-12 font-sans text-caption font-semibold text-dim-2">{t(g.key)}</h3>
          <ul className="m-0 list-none p-0">
            {g.rows.map((c) => {
              const answer = c.messages.find((m) => m.role === "assistant")?.content ?? "";
              return (
                <li key={c.id} className="group relative">
                  <button type="button" onClick={() => { onOpen(c); onClose(); }}
                    className="block w-full bg-transparent px-22 py-12 text-left transition-colors duration-hover ease-out hover:bg-ink-wash">
                    <span className="flex items-baseline justify-between gap-10">
                      <span className="min-w-0 truncate font-sans text-body-s font-semibold text-ink">{c.preview}</span>
                      <span className="flex-none font-sans text-caption text-dim-2 group-hover:opacity-0 group-focus-within:opacity-0">{when(c.updated_at)}</span>
                    </span>
                    {answer && <span className="mt-2 block truncate font-sans text-caption text-dim-2">{answer}</span>}
                  </button>
                  <button type="button" onClick={() => onDelete(c)} aria-label={t("assistant.history.delete", { name: c.preview })}
                    className="tap absolute right-14 top-10 grid h-[28px] w-[28px] place-items-center rounded-pill bg-transparent text-dim-2 opacity-0 transition-[opacity,background-color] duration-hover ease-out hover:bg-surface hover:text-alert focus-visible:opacity-100 group-hover:opacity-100">
                    <Icon name="close" size={13} />
                  </button>
                </li>);
            })}
          </ul>
        </section>))}
    </SidePanel>
  );
}
