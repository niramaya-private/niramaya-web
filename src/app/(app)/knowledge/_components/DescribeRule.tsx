"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { KbKind } from "@/lib/types";
import { Badge, Button, ErrorNote } from "@/components/ui";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Icon } from "@/components/app/icons";

interface Draft { title: string; body: string; kind: KbKind; tags: string[]; applies_when: string | null }
const KINDS: KbKind[] = ["rule", "protocol", "note"];

/** Say or write the whole rule once; get a structured draft back to edit and save. Nothing is saved until the doctor says so. */
export function DescribeRule({ onSaved }: { onSaved: () => void }) {
  const { t, err } = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<(Draft & { engine: string }) | null>(null);

  async function make() {
    if (text.trim().length < 10) return;
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ draft: Draft; engine: string }>("/api/kb/draft", { body: { text: text.trim() } });
      setDraft({ ...data.draft, engine: data.engine });
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  async function save() {
    if (!draft) return;
    setBusy(true); setError(null);
    try {
      await api("/api/kb", { body: { title: draft.title.trim(), body: draft.body.trim(), kind: draft.kind, tags: draft.tags, enabled: true } });
      setDraft(null); setText(""); onSaved();
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <section aria-label={t("kb.describe.title")} className="mb-26 rounded-card border-hair border-[color-mix(in_srgb,var(--pine-2)_16%,transparent)] bg-[linear-gradient(160deg,var(--hero-field)_0%,var(--ink-wash)_60%,var(--surface)_130%)] p-22">
      <h2 className="m-0 font-serif text-h3 font-medium text-ink">{t("kb.describe.title")}</h2>
      {!draft ? (
        <>
          <div className="relative mt-12">
            <Textarea aria-label={t("kb.describe.title")} rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("kb.describe.placeholder")} className="pr-[48px]" />
            <DictateButton className="absolute right-10 top-10" onText={(x) => setText((v) => appendText(v, x))} />
          </div>
          {error && <div className="mt-10"><ErrorNote message={error} /></div>}
          <div className="mt-12 flex justify-end"><Button disabled={busy || text.trim().length < 10} onClick={() => void make()}><Icon name="insights" size={14} />{busy ? t("kb.describe.working") : t("kb.describe.go")}</Button></div>
        </>
      ) : (
        <div className="reveal-in mt-12 rounded-panel border-hair border-dashed border-dim bg-surface p-18">
          <div className="mb-12 flex flex-wrap items-center gap-8"><Badge tone="draft">{t("chart.state.draft")}</Badge><span className="font-sans text-caption text-dim-2">{t(draft.engine === "model" ? "kb.describe.by_model" : "kb.describe.by_rules")}</span></div>
          <div className="flex flex-col gap-12">
            <Input aria-label={t("kb.field.title")} value={draft.title} maxLength={160} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <Textarea aria-label={t("kb.field.body")} rows={4} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            <div className="flex flex-wrap items-center gap-12">
              <div role="radiogroup" aria-label={t("kb.field.kind")} className="inline-flex gap-4 rounded-pill border-hair border-line p-2">
                {KINDS.map((k) => <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })} className={cn("rounded-pill px-[14px] py-4 font-sans text-caption transition-colors duration-hover ease-out", draft.kind === k ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>{t(`kb.kind.${k}`)}</button>)}
              </div>
              <Input aria-label={t("kb.field.tags")} className="min-w-[14rem] flex-1" value={draft.tags.join(", ")} onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </div>
            {draft.applies_when && <p className="m-0 font-sans text-body-s text-dim-2"><span className="font-semibold text-ink">{t("kb.describe.applies")}</span> {draft.applies_when}</p>}
          </div>
          {error && <div className="mt-10"><ErrorNote message={error} /></div>}
          <div className="mt-14 flex justify-end gap-10"><Button variant="ghost" onClick={() => setDraft(null)}>{t("chart.discard")}</Button><Button disabled={busy || !draft.title.trim() || !draft.body.trim()} onClick={() => void save()}>{t("kb.save")}</Button></div>
        </div>)}
    </section>
  );
}
