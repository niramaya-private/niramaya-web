"use client";
import Link from "next/link";
import { type AttentionItem, type AttentionTile, TILE_META } from "@/lib/attention";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { Helper, Panel, PanelHeader, Skeleton } from "@/components/app/primitives";

const NAMES = 3;
const focus = "rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]";

/** A patient name that leads to the exact place the tile is about. Out of range readings carry their word, never colour alone. */
function Who({ it, tile }: { it: AttentionItem; tile: AttentionTile }) {
  const { t } = useT();
  const flagged = tile.key === "vitals" && it.flag;
  return (
    <Link href={it.href} className={cn("inline-flex items-center gap-4 font-sans text-caption font-medium text-ink no-underline hover:underline", focus)}>
      <span className="truncate">{it.name ?? "?"}</span>
      {it.access_ended && <span className="rounded-pill border-hair border-rule px-8 font-sans text-xs text-dim-2">{t("attention.access_ended")}</span>}
      {flagged && <span className={cn("rounded-pill border-hair px-8 font-sans text-xs", it.flag === "critical" ? "sev-stop" : "sev-check")}>{t(`attention.flag.${it.flag}`)}</span>}
    </Link>
  );
}

function TileRow({ tile }: { tile: AttentionTile }) {
  const { t } = useT();
  const meta = TILE_META[tile.key];
  const people = tile.items.filter((it, i, a) => a.findIndex((o) => o.patient_id === it.patient_id) === i);
  const rest = tile.items.length >= NAMES && tile.count > tile.items.length ? tile.count - tile.items.length : 0;
  return (
    <li className="flex min-w-0 items-center gap-12 border-b border-rule py-12">
      <span className="flex h-32 w-32 flex-none items-center justify-center rounded-pill bg-ink-wash text-ink"><Icon name={meta.icon} size={16} /></span>
      <div className="min-w-0 flex-1">
        <Link href={tile.href} className={cn("block font-sans text-body-s font-semibold text-ink no-underline hover:underline", focus)}>{t(`attention.tile.${tile.key}`)}</Link>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-12 gap-y-2">
          {people.slice(0, NAMES).map((it) => <Who key={it.patient_id} it={it} tile={tile} />)}
          {rest > 0 && <span className="font-sans text-caption text-dim-2">{t("attention.more", { n: rest })}</span>}
        </div>
      </div>
      <Link href={tile.href} aria-label={t(`attention.tile.${tile.key}`) + ": " + tile.count}
        className={cn("inline-flex h-32 min-w-32 flex-none items-center justify-center rounded-pill border-hair px-12 font-num text-body-s font-medium no-underline", meta.tone === "clinical" ? "sev-check" : "border-rule bg-ink-wash text-ink", focus)}>
        {tile.count}
      </Link>
    </li>
  );
}

/** The doctor's "what needs me now": every request and signal patients sent, counted by the server, one row each. */
export function Attention({ tiles, total, error }: { tiles: AttentionTile[] | null; total: number; error: boolean }) {
  const { t } = useT();
  return (
    <Panel aria-label={t("attention.title")}>
      <PanelHeader title={t("attention.title")} meta={tiles ? (total > 0 ? t("attention.total", { n: total }) : undefined) : undefined} />
      {tiles === null ? (
        <div className="flex flex-col gap-16 py-8">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full" />)}</div>
      ) : tiles.length === 0 ? (
        <Helper>{error ? t("attention.error") : t("attention.clear")}</Helper>
      ) : (
        <ul className="m-0 grid list-none grid-cols-2 gap-x-32 p-0">{tiles.map((x) => <TileRow key={x.key} tile={x} />)}</ul>
      )}
    </Panel>
  );
}
