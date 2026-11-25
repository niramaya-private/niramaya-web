"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button as BaseButton } from "@/components/shadcn/button";
import { Icon, type IconName } from "@/components/app/icons";
import { EmptyState as EmptyBlock, Helper, Notice as NoticeBlock, Panel, SectionLabel } from "@/components/app/primitives";
import {} from "@/components/app/form";
import { Textarea } from "@/components/shadcn/textarea";

/**
 * The Niramaya vocabulary, built on the shared surfaces in components/app and the shadcn primitives.
 * Machine output is always labelled Draft, Confirmed or Unknown. Unknown is never rendered as fine.
 */

export function Button({ variant = "primary", size = "sm", className, ...p }: Omit<React.ComponentProps<typeof BaseButton>, "variant"> & { variant?: "primary" | "ghost" | "danger" }) {
  return <BaseButton {...p} size={size} variant={variant === "danger" ? "primary" : variant} className={cn(variant === "danger" && "bg-alert", className)} />;
}

export function Card({ title, meta, children, className, id }: { title?: string; meta?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <Panel id={id} className={className}>
      {title && (
        <div className="mb-14 flex items-baseline justify-between gap-14">
          <h2 className="m-0 font-disp text-h3 leading-[1.1] tracking-disp text-ink">{title}</h2>
          {meta ? <SectionLabel className="text-right">{meta}</SectionLabel> : null}
        </div>
      )}
      {children}
    </Panel>
  );
}

const tones = {
  // Draft is dashed and hollow, Confirmed is a solid fill: the two states differ in shape as well as in word.
  draft: "border-panel border-dashed border-dim bg-transparent text-ink",
  confirmed: "border-panel border-ink bg-ink text-bg",
  unknown: "border-panel border-rule bg-transparent text-dim-2",
  danger: "border-panel border-alert bg-alert text-bg",
  check: "border-panel border-ink bg-bucket-fixed text-ink",
  info: "border-panel border-ink bg-bucket-savings text-ink",
  neutral: "border-panel border-rule bg-ink-wash text-ink",
} as const;
export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-4 whitespace-nowrap rounded-pill px-10 py-2 font-num text-micro uppercase tracking-micro", tones[tone])}>{children}</span>;
}

/** Machine output is always labelled. "Unknown" is never rendered as normal. */
export function StateBadge({ state }: { state: "draft" | "confirmed" | "unknown" }) {
  const { t } = useT();
  const glyph: Record<typeof state, IconName> = { draft: "clock", confirmed: "check", unknown: "unknown" };
  return <Badge tone={state}><Icon name={glyph[state]} size={11} />{t(`chart.state.${state}`)}</Badge>;
}

export function FlagBadge({ flag }: { flag: string }) {
  const { t } = useT();
  const tone = flag === "normal" ? "neutral" : flag === "unknown" ? "unknown" : flag === "critical" ? "danger" : "check";
  return <Badge tone={tone}>{t(`chart.flag.${flag}`)}</Badge>;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT();
  return <NoticeBlock title={message} onRetry={onRetry} retrying={false} className={cn("w-full max-w-none", !onRetry && "[&_button]:hidden")} body={onRetry ? t("error.nothing_lost") : undefined} />;
}

export function Loading() {
  const { t } = useT();
  return <p role="status" className="m-0 font-num text-micro uppercase tracking-micro text-dim">{t("common.loading")}</p>;
}

/** A first-class screen, not an empty state. With a patient id it also offers emergency (break-glass) access: a written reason, 30 minutes, read only, always reviewed. */
export function ConsentRequired({ patientId, onOpened }: { patientId?: string; onOpened?: () => void }) {
  const { t, err } = useT();
  const [ask, setAsk] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open() {
    setBusy(true); setError(null);
    try { await api("/api/break-glass", { body: { patient_id: patientId, reason: reason.trim() } }); setAsk(false); onOpened?.(); }
    catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  return (
    <Panel role="alert" className="mx-auto max-w-[560px] items-center p-32 text-center">
      <Mascot state="concerned" size={88} />
      <h1 className="m-0 mt-14 font-disp text-h2 leading-[1.05] tracking-disp">{t("chart.consent.title")}</h1>
      <Helper className="mt-8 max-w-[46ch]">{t("chart.consent.body")}</Helper>
      {patientId && !ask && (
        <button onClick={() => setAsk(true)} className="mt-22 rounded-xs bg-transparent p-0 font-sans text-caption font-semibold text-alert underline underline-offset-[3px]">{t("bg.open")}</button>
      )}
      {patientId && ask && (
        <div className="sev-stop mt-22 w-full rounded-panel border-panel p-18 text-left">
          <p className="m-0 text-body-s font-semibold">{t("bg.title")}</p>
          <Helper className="mt-4">{t("bg.note")}</Helper>
          <Textarea aria-label={t("bg.reason")} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("bg.reason")} className="mt-12" />
          {error && <p role="alert" className="m-0 mt-8 text-caption text-alert">{error}</p>}
          <div className="mt-14 flex flex-wrap gap-12">
            <Button variant="danger" disabled={busy || reason.trim().length < 15} onClick={open}>{t("bg.go")}</Button>
            <Button variant="ghost" onClick={() => setAsk(false)}>{t("common.cancel")}</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** Where a claim came from. Tap to open the record line it points at. */
export function SourceChip({ label, onClick }: { label: string; onClick?: () => void }) {
  const cls = "inline-flex items-center gap-4 rounded-pill border-panel border-ink bg-transparent px-10 py-2 font-num text-micro uppercase tracking-micro text-ink";
  if (!onClick) return <span className={cls}><Icon name="search" size={10} />{label}</span>;
  return (
    <button type="button" onClick={onClick} className={cn(cls, "transition-colors duration-hover ease-out hover:bg-ink-wash")}>
      <Icon name="search" size={10} />{label}
    </button>
  );
}

const sevClass = { stop: "sev-stop", resolved: "sev-info", check: "sev-check", info: "sev-info", not_checked: "sev-not-checked" } as const;
const sevBadge = {
  stop: "bg-alert text-bg border-alert", resolved: "bg-bucket-savings text-ink border-ink", check: "bg-bucket-fixed text-ink border-ink",
  info: "bg-bucket-savings text-ink border-ink", not_checked: "bg-transparent text-dim-2 border-dim border-dashed",
} as const;
const sevIcon: Record<keyof typeof sevClass, IconName> = { stop: "alert", resolved: "check", check: "alert", info: "info", not_checked: "unknown" };
export type Severity = keyof typeof sevClass;

/** A clinical finding. Colour is never the only signal: each severity has a glyph and a word. */
export function SeverityBanner({ severity, title, children, className }: { severity: Severity; title: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const { t } = useT();
  return (
    <div role={severity === "stop" ? "alert" : undefined} className={cn("reveal-in rounded-notice border-panel p-14 pr-18", sevClass[severity], className)}>
      <div className="flex items-start gap-12">
        <span aria-hidden className={cn("mt-2 grid h-22 w-22 flex-none place-items-center rounded-pill border-panel", sevBadge[severity])}>
          <Icon name={sevIcon[severity]} size={13} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-body-s font-semibold leading-[1.3]">
            <span className={cn("mr-8 font-num text-micro uppercase tracking-micro", severity === "stop" ? "text-alert" : "text-dim-2")}>{t(`sev.${severity}`)}</span>
            {title}
          </p>
          {children && <div className="mt-4 text-caption leading-[1.45] text-dim-2">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function PageHeader({ title, purpose, action }: { title: string; purpose?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-22 flex flex-wrap items-end justify-between gap-22">
      <div className="min-w-0">
        <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp text-ink sm:text-h1">{title}</h1>
        {purpose && <p className="m-0 mt-8 max-w-[62ch] font-sans text-body text-dim-2">{purpose}</p>}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-12">{action}</div> : null}
    </div>
  );
}

/** One sentence and one action, drawn as a panel. */
export function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <Panel className="items-start border-dashed">
      <EmptyBlock title={message} action={action} className="py-4" />
    </Panel>
  );
}

/** Says what happened and that nothing was lost. */
export function Notice({ tone = "info", children }: { tone?: "info" | "check"; children: React.ReactNode }) {
  return (
    <div role="status" className={cn("rounded-notice border-panel p-14 pr-18 text-caption leading-[1.45]", tone === "check" ? "sev-check" : "sev-info")}>
      {children}
    </div>
  );
}

export function Mascot({ state = "idle", size = 40 }: { state?: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/nirmaya/nirmaya-${state}.svg`} alt="" width={size} height={size} />;
}

/** Hold to confirm: a one second press with a progress fill, so a signature cannot happen by accident. Space or Enter held works too. */
export function HoldButton({ children, onConfirm, disabled, ms = 1000, className = "" }: { children: React.ReactNode; onConfirm: () => void; disabled?: boolean; ms?: number; className?: string }) {
  const [p, setP] = useState(0);
  const raf = useRef<number | null>(null);
  const done = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  useEffect(() => { onConfirmRef.current = onConfirm; });
  const stop = () => { if (raf.current) cancelAnimationFrame(raf.current); raf.current = null; setP(0); };
  const begin = () => {
    if (disabled || raf.current) return;
    done.current = false;
    const t0 = performance.now();
    const step = () => {
      const v = Math.min(1, (performance.now() - t0) / ms);
      setP(v);
      if (v >= 1) { if (!done.current) { done.current = true; onConfirmRef.current(); } raf.current = null; return; }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);
  return (
    <button type="button" disabled={disabled} onPointerDown={begin} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }}
      className={cn("relative inline-flex select-none items-center justify-center gap-8 overflow-hidden whitespace-nowrap rounded-pill border-panel border-ink bg-ink px-22 py-10 font-sans text-caption font-semibold text-bg shadow-stamp transition-[transform,box-shadow] duration-press ease-out",
        "active:translate-y-2 active:shadow-stamp-pressed disabled:opacity-[.55] disabled:cursor-default motion-reduce:transition-none", className)}>
      <span aria-hidden className="absolute inset-y-0 left-0" style={{ width: `${p * 100}%`, background: "color-mix(in srgb, var(--bg) 38%, var(--ink))" }} />
      <span className="relative">{children}</span>
    </button>
  );
}
