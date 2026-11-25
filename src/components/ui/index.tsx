"use client";
import { useId } from "react";
import { useT } from "@/i18n";

export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const v = { primary: "bg-neem-600 text-white hover:bg-neem-700", ghost: "border border-line bg-white text-ink hover:bg-neem-50", danger: "bg-danger text-white hover:opacity-90" }[variant];
  return <button {...p} className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium transition disabled:opacity-50 ${v} ${className}`} />;
}

export function Field({ label, className = "", ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-muted">{label}</label>
      <input id={id} {...p} className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-white p-5 ${className}`}>
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

const tones = {
  draft: "bg-draft-bg text-draft", confirmed: "bg-ok-bg text-neem-900", unknown: "bg-unknown-bg text-unknown",
  danger: "bg-danger-bg text-danger", neutral: "bg-neem-50 text-neem-900",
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
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger">
      <span>{message}</span>
      {onRetry && <button onClick={onRetry} className="font-medium underline">{t("common.retry")}</button>}
    </div>
  );
}

export function Loading() {
  const { t } = useT();
  return <p role="status" className="text-sm text-muted">{t("common.loading")}</p>;
}

/** A first-class screen, not an empty state. */
export function ConsentRequired() {
  const { t } = useT();
  return (
    <div role="alert" className="mx-auto max-w-lg rounded-xl border border-line bg-white p-8 text-center">
      <h1 className="mb-2 text-xl font-semibold">{t("chart.consent.title")}</h1>
      <p className="text-sm text-muted">{t("chart.consent.body")}</p>
    </div>
  );
}
