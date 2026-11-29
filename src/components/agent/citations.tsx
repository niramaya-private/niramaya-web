"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { OverlayPortal } from "@/components/app/overlay";
import { Icon } from "@/components/app/icons";
import type { Source } from "./parts";

/** Where a record source lives in the chart. */
const CHART_TAB: Record<string, string> = {
  lab: "records", prescription: "records", document: "records", visit: "records",
  medication: "medicines", dose: "medicines",
  care_item: "careplan", device: "monitoring", vital: "monitoring",
};

type Kind = "kb" | "case" | "record" | "lab" | "safety" | "web";
const kindOf = (s: Source): Kind => {
  const k = s.kind ?? s.type;
  if (k === "kb" || k === "knowledge") return "kb";
  if (k === "case") return "case";
  if (k === "web") return "web";
  if (k === "safety" || k === "rule") return "safety";
  return s.type === "lab" ? "lab" : "record";
};

/** What the supporting text says, without the planner's lead-in ("From your knowledge base, your rule "X": "). */
const cleanSnippet = (text?: string) => (text ?? "").replace(/^From your (?:knowledge base|earlier consults[^:]*)[,:]?\s*(?:your (?:rule|protocol|note)\s*)?(?:"[^"]*")?:?\s*/i, "").trim();

interface Target { href?: string; external?: boolean; why?: string }
function targetOf(s: Source, patientId: string | null): Target {
  const k = kindOf(s);
  if (k === "web") return s.url ? { href: s.url, external: true } : { why: "cite.no_link" };
  if (k === "kb") return { href: `/knowledge?rule=${s.id}` };
  if (k === "case") return { href: `/knowledge?tab=cases&case=${s.id}` };
  if (k === "safety") return { why: "cite.no_detail" };
  if (s.type === "patient") return { href: `/patients/${s.id}` };
  if (s.type === "consult") return { href: `/consults/${s.id}` };
  if (!patientId) return { why: "cite.open_patient" };
  const tab = CHART_TAB[s.type];
  return { href: `/patients/${patientId}${tab ? `?tab=${tab}` : ""}` };
}

function hostOf(url?: string | null) { try { return url ? new URL(url).hostname.replace(/^www\./, "") : null; } catch { return null; } }

/** A numbered source: hover or focus shows what it says, click opens it, and a source that cannot be opened says so. */
function SourceButton({ s, n, patientId, row = false }: { s: Source; n: number; patientId: string | null; row?: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const btn = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const kind = kindOf(s);
  const target = targetOf(s, patientId);
  const label = s.label || t(`cite.kind.${kind}`);
  const show = () => { const r = btn.current?.getBoundingClientRect(); if (r) setAt({ x: Math.min(r.left, window.innerWidth - 340), y: r.bottom + 8 > window.innerHeight - 200 ? r.top - 8 : r.bottom + 8 }); };
  const flip = at && btn.current ? btn.current.getBoundingClientRect().bottom + 8 > window.innerHeight - 200 : false;
  useEffect(() => {
    if (!at) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAt(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at]);
  const open = () => {
    if (!target.href) return;
    if (target.external) window.open(target.href, "_blank", "noopener,noreferrer"); else router.push(target.href);
  };
  const snippet = cleanSnippet(s.snippet);
  const host = hostOf(s.url);
  return (
    <>
      <button ref={btn} type="button" onClick={open} onMouseEnter={show} onMouseLeave={() => setAt(null)} onFocus={show} onBlur={() => setAt(null)}
        aria-label={t("cite.source", { n, title: label })} aria-disabled={!target.href || undefined} aria-expanded={!!at}
        className={cn("font-sans font-semibold transition-colors duration-hover ease-out",
          row ? "inline-flex max-w-full items-center gap-8 rounded-pill border-hair border-rule bg-surface px-12 py-2 text-caption text-ink hover:border-pine-2 hover:bg-ink-wash"
            : "mx-px inline rounded-xs bg-transparent px-2 align-super text-xs font-semibold leading-none text-pine-2 hover:bg-mint-soft hover:text-pine",
          !target.href && "cursor-default opacity-80")}>
        {row ? <><span className="grid h-16 min-w-16 place-items-center rounded-pill bg-mint-soft px-4 text-xs text-pine">{n}</span><span className="min-w-0 truncate">{label}</span></> : n}
      </button>
      {at && (
        <OverlayPortal>
          <div role="tooltip" style={{ left: at.x, top: flip ? undefined : at.y, bottom: flip ? window.innerHeight - at.y : undefined }} className="pointer-events-none fixed z-[70] w-[320px] max-w-[calc(100vw-24px)] rounded-lg border-hair border-rule bg-surface p-16 shadow-overlay">
            <span className="inline-flex rounded-pill border-hair border-pine-2 bg-hero-field px-8 py-px font-sans text-xs font-semibold text-pine">{t(`cite.kind.${kind}`)}</span>
            <p className="m-0 mt-8 font-sans text-body-s font-semibold text-ink">{label}</p>
            {snippet && <p className="m-0 mt-4 line-clamp-3 font-sans text-caption leading-normal text-dim-2">{snippet}</p>}
            {host && <p className="m-0 mt-8 font-sans text-xs text-dim-2">{host}</p>}
            <p className="m-0 mt-8 font-sans text-xs font-medium text-ink">{target.href ? t(target.external ? "cite.open_web" : "cite.open") : t(target.why ?? "cite.no_link")}</p>
          </div>
        </OverlayPortal>)}
    </>
  );
}

/** Answer text with every [n] turned into a numbered source badge, in place. */
export function AnswerText({ text, sources, patientId = null, className }: { text: string; sources: Source[]; patientId?: string | null; className?: string }) {
  const byN = new Map(sources.map((s) => [s.n, s]));
  const parts = text.split(/(\[\d+\])/g);
  let prev = -1; // the same marker twice in a row says nothing new: show it once
  return (
    <p className={className}>
      {parts.map((p, i) => {
        const m = p.match(/^\[(\d+)\]$/);
        const s = m ? byN.get(Number(m[1])) : undefined;
        if (!s) { if (p.trim()) prev = -1; return <span key={i}>{p}</span>; }
        const n = Number(m![1]);
        if (n === prev) return null;
        prev = n;
        return <SourceButton key={i} s={s} n={n} patientId={patientId} />;
      })}
    </p>
  );
}

/** All the sources under an answer, so the doctor sees them at once. */
export function SourcesRow({ sources, patientId = null }: { sources: Source[]; patientId?: string | null }) {
  const { t } = useT();
  const seen = sources.filter((s) => s.n != null);
  if (seen.length === 0) return null;
  return (
    <ul className="m-0 mt-12 flex list-none flex-wrap gap-8 p-0" aria-label={t("cite.sources")}>
      {seen.map((s) => <li key={`${s.n}-${s.id}`} className="min-w-0 max-w-full"><SourceButton s={s} n={s.n!} patientId={patientId} row /></li>)}
    </ul>
  );
}

/** Sources as a quiet list: kind, title and a one line snippet, each opening its record. Collapsed by default when there are more than four. */
export function SourcesBlock({ sources, patientId = null }: { sources: Source[]; patientId?: string | null }) {
  const { t } = useT();
  const router = useRouter();
  const list = sources.filter((s, i) => s.n != null && sources.findIndex((o) => o.n === s.n) === i);
  const [open, setOpen] = useState(list.length <= 4);
  if (list.length === 0) return null;
  return (
    <div className="mt-16 border-t-hair border-rule pt-12">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-8 rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-ink">
        {t("cite.sources")}<span className="font-medium text-dim-2">{list.length}</span><Icon name="chevronDown" size={12} className={cn("transition-transform duration-hover", open && "rotate-180")} />
      </button>
      {open && (
        <ol className="m-0 mt-8 flex list-none flex-col p-0">
          {list.map((s) => {
            const kind = kindOf(s);
            const target = targetOf(s, patientId);
            const snippet = cleanSnippet(s.snippet) || hostOf(s.url) || "";
            const go = () => { if (!target.href) return; if (target.external) window.open(target.href, "_blank", "noopener,noreferrer"); else router.push(target.href); };
            return (
              <li key={s.n}>
                <button type="button" onClick={go} aria-disabled={!target.href || undefined} title={target.href ? t(target.external ? "cite.open_web" : "cite.open") : t(target.why ?? "cite.no_link")}
                  className={cn("grid w-full grid-cols-[24px_minmax(0,1fr)] items-baseline gap-x-8 rounded-lg bg-transparent px-8 py-8 text-left font-sans hover:bg-surface", !target.href && "cursor-default")}>
                  <span className="text-caption font-semibold text-pine-2">{s.n}</span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-8"><span className="min-w-0 truncate text-caption font-semibold text-ink">{s.label || t(`cite.kind.${kind}`)}</span><span className="flex-none text-xs text-dim-2">{t(`cite.kind.${kind}`)}</span></span>
                    {snippet && <span className="block truncate text-caption text-dim-2">{snippet}</span>}
                  </span>
                </button>
              </li>);
          })}
        </ol>)}
    </div>
  );
}
