"use client";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import type { KbEntry } from "@/lib/types";
import { Switch } from "@/components/app/Switch";
import { Icon } from "@/components/app/icons";

/** One rule as a card: the kind, the title in the serif, the words clamped to four lines, tags, and quiet actions that show on hover or focus. */
export function RuleCard({ r, onToggle, onEdit, onDelete }: { r: KbEntry; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t, lang } = useT();
  return (
    <article className={cn("group relative flex h-full min-h-[236px] flex-col rounded-panel border-hair border-rule bg-surface p-22 transition-[border-color,box-shadow] duration-hover ease-out hover:border-[color-mix(in_srgb,var(--pine-2)_35%,transparent)] hover:shadow-[0_18px_36px_-24px_rgb(4_33_29/0.35)]", !r.enabled && "bg-[color-mix(in_srgb,var(--surface)_60%,var(--bg))]")}>
      <div className="flex items-center justify-between gap-10">
        <span className="rounded-pill border-hair border-pine-2 bg-ink-wash px-10 py-2 font-sans text-caption font-semibold text-pine">{t(`kb.kind.${r.kind}`)}</span>
        <Switch checked={r.enabled} onChange={onToggle} label={t(r.enabled ? "kb.enabled" : "kb.off")} />
      </div>
      <button type="button" onClick={onEdit} className="mt-14 block w-full bg-transparent p-0 text-left">
        <h3 className={cn("m-0 break-words font-serif text-[22px] font-medium leading-[1.2] text-ink", !r.enabled && "text-dim-2")}>{r.title}</h3>
        <p className="m-0 mt-8 line-clamp-4 whitespace-pre-wrap break-words font-sans text-body-s leading-[1.55] text-dim-2">{r.body}</p>
      </button>
      <div className="mt-auto flex items-end justify-between gap-12 pt-[16px]">
        <ul className="m-0 flex min-w-0 list-none flex-wrap gap-6 p-0">
          {r.tags.slice(0, 3).map((x) => <li key={x} className="max-w-[10rem] truncate rounded-pill bg-ink-wash px-10 py-2 font-sans text-caption text-dim-2">{x}</li>)}
          {r.tags.length > 3 && <li className="rounded-pill px-6 py-2 font-sans text-caption text-dim-2">+{r.tags.length - 3}</li>}
        </ul>
        <span className="flex-none whitespace-nowrap font-sans text-caption text-dim-2 transition-opacity duration-hover group-focus-within:opacity-0 group-hover:opacity-0">{r.updated_at ? t("kb.edited", { when: timeAgo(r.updated_at, lang) }) : ""}</span>
      </div>
      <div className="absolute bottom-14 right-14 flex gap-6 opacity-0 transition-opacity duration-hover ease-out focus-within:opacity-100 group-hover:opacity-100">
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-6 rounded-pill border-hair border-line bg-surface px-12 py-4 font-sans text-caption font-semibold text-ink hover:bg-ink-wash">{t("kb.edit")}</button>
        <button type="button" onClick={onDelete} aria-label={`${t("kb.delete")}: ${r.title}`} className="inline-flex items-center gap-6 rounded-pill border-hair border-line bg-surface px-12 py-4 font-sans text-caption font-semibold text-alert hover:bg-ink-wash"><Icon name="close" size={12} />{t("kb.delete")}</button>
      </div>
    </article>
  );
}
