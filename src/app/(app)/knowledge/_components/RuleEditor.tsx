"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { KbKind } from "@/lib/types";
import { Button } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { Field } from "@/components/app/form";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Switch } from "@/components/app/Switch";
import { Helper, Notice, SidePanel } from "@/components/app/primitives";

export type Draft = { id?: string; title: string; body: string; kind: KbKind; tags: string; enabled: boolean };
export const BLANK: Draft = { title: "", body: "", kind: "rule", tags: "", enabled: true };
const TEMPLATES = [
  { key: "fever", title: "kb.tpl.fever.title", body: "kb.tpl.fever.body" },
  { key: "diabetic", title: "kb.tpl.diabetic.title", body: "kb.tpl.diabetic.body" },
];
const KINDS: KbKind[] = ["rule", "protocol", "note"];

interface Tried { answer: string; used: string[] }

/** The editor beside the list: write it in plain words, pick a kind, and try a sample question against your saved rules. */
export function RuleEditor({ draft, onChange, onClose, onSave, busy, error, triggerRef }: {
  draft: Draft | null; onChange: (d: Draft) => void; onClose: () => void; onSave: () => void; busy: boolean; error: string | null; triggerRef: React.RefObject<HTMLElement | null>;
}) {
  const { t, err, lang } = useT();
  const [q, setQ] = useState("");
  const [trying, setTrying] = useState(false);
  const [tried, setTried] = useState<Tried | { error: string } | null>(null);

  async function tryIt() {
    if (!q.trim()) return;
    setTrying(true); setTried(null);
    try {
      const { data } = await api<{ answer: string; sources?: { kind?: string; type?: string; label: string }[] }>("/api/agent/chat", { body: { message: q.trim(), language: lang, history: [] } });
      setTried({ answer: data.answer, used: (data.sources ?? []).filter((s) => (s.kind ?? s.type) === "kb" || s.type === "knowledge").map((s) => s.label) });
    } catch (x) { setTried({ error: err(x) }); } finally { setTrying(false); }
  }

  return (
    <SidePanel open={!!draft} onClose={onClose} width={500} triggerRef={triggerRef} title={draft?.id ? t("kb.edit_title") : t("kb.add")}
      footer={<><Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" form="kb-form" disabled={busy || !draft?.title.trim() || !draft?.body.trim()}>{t("kb.save")}</Button></>}>
      {draft && (
        <form id="kb-form" onSubmit={(e) => { e.preventDefault(); onSave(); }} className="flex flex-col gap-18 px-22 py-18">
          {!draft.id && (
            <div className="flex flex-wrap items-center gap-8">
              <span className="font-sans text-caption text-dim-2">{t("kb.templates")}</span>
              {TEMPLATES.map((x) => (
                <button key={x.key} type="button" onClick={() => onChange({ ...draft, title: t(x.title), body: t(x.body) })}
                  className="rounded-pill border-hair border-rule bg-surface px-12 py-4 font-sans text-caption font-medium text-ink transition-colors duration-hover ease-out hover:border-pine-2 hover:bg-ink-wash">{t(x.title)}</button>))}
            </div>)}
          <Field id="kb-title" action={<DictateButton onText={(x) => onChange({ ...draft, title: appendText(draft.title, x) })} />} label={t("kb.field.title")}><Input id="kb-title" maxLength={160} value={draft.title} onChange={(e) => onChange({ ...draft, title: e.target.value })} /></Field>
          <Field id="kb-body" action={<DictateButton onText={(x) => onChange({ ...draft, body: appendText(draft.body, x) })} />} label={t("kb.field.body")} helper={t("kb.helper")}><Textarea id="kb-body" rows={9} value={draft.body} onChange={(e) => onChange({ ...draft, body: e.target.value })} /></Field>
          <div>
            <span className="mb-6 block font-sans text-caption font-medium text-ink">{t("kb.field.kind")}</span>
            <div role="radiogroup" aria-label={t("kb.field.kind")} className="inline-flex gap-4 rounded-pill border-hair border-line p-2">
              {KINDS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => onChange({ ...draft, kind: k })}
                  className={cn("rounded-pill px-[16px] py-6 font-sans text-caption transition-colors duration-hover ease-out", draft.kind === k ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>{t(`kb.kind.${k}`)}</button>))}
            </div>
          </div>
          <Field id="kb-tags" label={t("kb.field.tags")} helper={t("kb.tags_help")}><Input id="kb-tags" value={draft.tags} onChange={(e) => onChange({ ...draft, tags: e.target.value })} /></Field>
          <Switch checked={draft.enabled} onChange={(v) => onChange({ ...draft, enabled: v })} label={t("kb.enabled_long")} />
          {error && <Notice title={error} />}

          <section aria-label={t("kb.try.title")} className="rounded-notice border-hair border-rule bg-bg p-[16px]">
            <h3 className="m-0 font-sans text-body-s font-semibold text-ink">{t("kb.try.title")}</h3>
            <Helper className="mt-2">{t("kb.try.note")}</Helper>
            <div className="mt-10 flex gap-8">
              <Input aria-label={t("kb.try.title")} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void tryIt(); } }} placeholder={t("kb.try.placeholder")} />
              <Button type="button" variant="ghost" disabled={trying || !q.trim()} onClick={() => void tryIt()}>{t("kb.try.go")}</Button>
            </div>
            {tried && ("error" in tried ? <p role="alert" className="m-0 mt-10 font-sans text-caption text-alert">{tried.error}</p> : (
              <div className="mt-10" role="status">
                <p className="m-0 mb-6 font-sans text-caption font-semibold text-pine">{tried.used.length ? t("kb.try.used", { title: tried.used.join(", ") }) : t("kb.try.none")}</p>
                <p className="m-0 line-clamp-5 whitespace-pre-wrap break-words font-sans text-caption text-dim-2">{tried.answer}</p>
              </div>))}
          </section>
        </form>)}
    </SidePanel>
  );
}
