"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n";
import { api } from "@/lib/api";

export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const v = { primary: "bg-neem-600 text-white hover:bg-neem-700", ghost: "border border-line bg-surface text-ink hover:bg-neem-50", danger: "bg-stop text-white hover:opacity-90" }[variant];
  return <button {...p} className={`press inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium disabled:opacity-50 ${v} ${className}`} />;
}

export function Field({ label, className = "", ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-muted">{label}</label>
      <input id={id} {...p} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm focus:border-neem-600" />
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 ${className}`}>
      {title && <h2 className="mb-3 font-display text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

const tones = {
  draft: "border border-dashed border-muted/60 bg-transparent text-muted", confirmed: "bg-fine-bg text-fine", unknown: "bg-unknown-bg text-unknown",
  danger: "bg-stop-bg text-stop", check: "bg-check-bg text-check", info: "bg-info-bg text-info", neutral: "bg-neem-50 text-ink",
} as const;
export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** Machine output is always labelled. "Unknown" is never rendered as normal. */
export function StateBadge({ state }: { state: "draft" | "confirmed" | "unknown" }) {
  const { t } = useT();
  return <Badge tone={state}>{t(`chart.state.${state}`)}</Badge>;
}

export function FlagBadge({ flag }: { flag: string }) {
  const { t } = useT();
  const tone = flag === "normal" ? "confirmed" : flag === "unknown" ? "unknown" : flag === "critical" ? "danger" : "draft";
  return <Badge tone={tone}>{t(`chart.flag.${flag}`)}</Badge>;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-stop-bg px-4 py-3 text-sm text-stop">
      <span>{message}</span>
      {onRetry && <button onClick={onRetry} className="font-medium underline">{t("common.retry")}</button>}
    </div>
  );
}

export function Loading() {
  const { t } = useT();
  return <p role="status" className="text-sm text-muted">{t("common.loading")}</p>;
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
    <div role="alert" className="mx-auto max-w-lg rounded-xl border border-line bg-surface p-8 text-center">
      <Mascot state="concerned" size={72} />
      <h1 className="mb-2 mt-2 font-display text-xl font-semibold">{t("chart.consent.title")}</h1>
      <p className="text-sm text-muted">{t("chart.consent.body")}</p>
      {patientId && !ask && <button onClick={() => setAsk(true)} className="mt-5 text-sm font-medium text-stop underline">{t("bg.open")}</button>}
      {patientId && ask && (
        <div className="mt-5 rounded-lg border border-stop bg-stop-bg p-4 text-left">
          <p className="font-medium">{t("bg.title")}</p>
          <p className="mt-1 text-sm text-muted">{t("bg.note")}</p>
          <textarea aria-label={t("bg.reason")} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("bg.reason")} className="mt-3 w-full rounded-md border border-line bg-surface p-2 text-sm text-ink" />
          {error && <p className="mt-2 text-sm text-stop">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="danger" disabled={busy || reason.trim().length < 15} onClick={open}>{t("bg.go")}</Button>
            <Button variant="ghost" onClick={() => setAsk(false)}>{t("common.cancel")}</Button>
          </div>
        </div>)}
    </div>
  );
}

/** Where a claim came from. Tap to open the record line it points at. */
export function SourceChip({ label, onClick }: { label: string; onClick?: () => void }) {
  return <button type="button" onClick={onClick} className="font-data inline-flex items-center rounded-md border border-line bg-wash px-2 py-0.5 text-xs text-muted hover:border-neem-600">{label}</button>;
}

const sevStyle = {
  stop: "border-stop bg-stop-bg text-ink", resolved: "border-info bg-info-bg text-ink", check: "border-check bg-check-bg text-ink", info: "border-info bg-info-bg text-ink", not_checked: "border-dashed border-muted/60 bg-transparent text-ink",
} as const;
const sevText = { resolved: "text-info", stop: "text-stop", check: "text-check", info: "text-info", not_checked: "text-muted" } as const;
export type Severity = keyof typeof sevStyle;

/** A clinical finding. Colour is never the only signal: each severity has an icon and a word. */
export function SeverityBanner({ severity, title, children, className = "" }: { severity: Severity; title: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const { t } = useT();
  const icon = { stop: "!", resolved: "\u2713", check: "!", info: "i", not_checked: "-" }[severity];
  return (
    <div role={severity === "stop" ? "alert" : undefined} className={`anim-rise rounded-lg border p-3 text-sm ${sevStyle[severity]} ${className}`}>
      <div className="flex items-start gap-2">
        <span aria-hidden className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${sevText[severity]} border-current`}>{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="font-medium"><span className={`mr-2 text-xs font-semibold uppercase tracking-wide ${sevText[severity]}`}>{t(`sev.${severity}`)}</span>{title}</p>
          {children && <div className="mt-1 text-muted">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function PageHeader({ title, purpose, action }: { title: string; purpose?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        {purpose && <p className="mt-1 text-sm text-muted">{purpose}</p>}
      </div>
      {action}
    </div>
  );
}

/** One sentence and one action. The mascot keeps it from feeling like an error. */
export function EmptyState({ message, action, mascot = "idle" }: { message: string; action?: React.ReactNode; mascot?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/nirmaya/nirmaya-${mascot}.svg`} alt="" width={72} height={72} />
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {action}
    </div>
  );
}

/** Says what happened and that nothing was lost. */
export function Notice({ tone = "info", children }: { tone?: "info" | "check"; children: React.ReactNode }) {
  return <div role="status" className={`rounded-lg border px-4 py-3 text-sm ${tone === "check" ? "border-check bg-check-bg" : "border-info bg-info-bg"}`}>{children}</div>;
}

export function DisclaimerBar() {
  const { t } = useT();
  return <div className="border-t border-line bg-wash px-4 py-1.5 text-center text-xs text-muted"><strong className="font-semibold text-ink">{t("app.disclaimer_short")}</strong> {t("app.disclaimer_tail")}</div>;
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
      className={`press relative inline-flex h-10 select-none items-center justify-center overflow-hidden rounded-lg bg-neem-600 px-4 text-sm font-medium text-white disabled:opacity-50 ${className}`}>
      <span aria-hidden className="absolute inset-y-0 left-0 bg-neem-900/50" style={{ width: `${p * 100}%` }} />
      <span className="relative">{children}</span>
    </button>
  );
}
