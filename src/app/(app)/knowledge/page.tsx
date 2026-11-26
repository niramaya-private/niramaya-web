"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useDelayedCommit } from "@/lib/use-delayed-commit";
import type { KbCase, KbEntry, KbKind } from "@/lib/types";
import { useT } from "@/i18n";
import { Badge, Button, ErrorNote, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { Field, Select } from "@/components/app/form";
import { Icon } from "@/components/app/icons";
import { EmptyState, Helper, Modal, Notice, Panel, Skeleton } from "@/components/app/primitives";
import { cn } from "@/lib/utils";

type Draft = { id?: string; title: string; body: string; kind: KbKind; tags: string; enabled: boolean };
const BLANK: Draft = { title: "", body: "", kind: "rule", tags: "", enabled: true };
const TEMPLATES: { key: string; title: string; body: string }[] = [
  { key: "fever", title: "kb.tpl.fever.title", body: "kb.tpl.fever.body" },
  { key: "diabetic", title: "kb.tpl.diabetic.title", body: "kb.tpl.diabetic.body" },
];
const list = (v: string | string[] | null | undefined) => (Array.isArray(v) ? v.join("; ") : v ?? "");

function Rules() {
  const { t, err } = useT();
  const { showToast } = useToast();
  const { schedule, pendingIds } = useDelayedCommit();
  const [rows, setRows] = useState<KbEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(() => {
    setError(null);
    api<KbEntry[]>("/api/kb").then((r) => setRows(r.data)).catch((x) => setError(err(x)));
  }, [err]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true); setSaveError(null);
    const payload = { title: draft.title.trim(), body: draft.body.trim(), kind: draft.kind, tags: draft.tags.split(",").map((x) => x.trim()).filter(Boolean), enabled: draft.enabled };
    try {
      if (draft.id) await api(`/api/kb/${draft.id}`, { method: "PATCH", body: payload });
      else await api("/api/kb", { body: payload });
      showToast(t("kb.saved"), "success");
      setDraft(null); load();
    } catch (x) { setSaveError(err(x)); } finally { setBusy(false); }
  }

  async function toggle(r: KbEntry) {
    setRows((p) => p?.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)) ?? p);
    try { await api(`/api/kb/${r.id}`, { method: "PATCH", body: { enabled: !r.enabled } }); } catch (x) { setError(err(x)); load(); }
  }
  const remove = (r: KbEntry) => schedule(`kb-${r.id}`, {
    message: t("kb.deleted", { title: r.title }),
    run: async () => { try { await api(`/api/kb/${r.id}`, { method: "DELETE" }); } catch (x) { setError(err(x)); } load(); },
  });
  const visible = (rows ?? []).filter((r) => !pendingIds.includes(`kb-${r.id}`));

  return (
    <div>
      <div className="mb-22 flex flex-wrap items-center gap-12">
        <Button ref={addRef} onClick={() => { setSaveError(null); setDraft(BLANK); }}><Icon name="plus" size={14} />{t("kb.add")}</Button>
        <span className="font-sans text-caption text-dim-2">{t("kb.templates")}</span>
        {TEMPLATES.map((x) => (
          <button key={x.key} type="button" onClick={() => { setSaveError(null); setDraft({ ...BLANK, title: t(x.title), body: t(x.body) }); }}
            className="rounded-pill border-panel border-ink bg-transparent px-14 py-8 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:bg-ink-wash max-sm:min-h-44">{t(x.title)}</button>))}
      </div>
      {error && <div className="mb-22"><ErrorNote message={error} onRetry={load} /></div>}
      {!rows && !error && <Panel aria-busy="true"><Skeleton className="h-[72px] w-full" /></Panel>}
      {rows && visible.length === 0 && (
        <Panel><div className="flex flex-col items-center"><Nirmaya state="idle" size={96} />
          <EmptyState title={t("kb.empty")} icon="plus" action={<Button onClick={() => setDraft(BLANK)}>{t("kb.add")}</Button>} /></div></Panel>)}
      {visible.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-14 p-0">
          {visible.map((r) => (
            <li key={r.id}>
              <Panel className={cn(!r.enabled && "opacity-70")}>
                <div className="flex flex-wrap items-start justify-between gap-12">
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 break-words font-disp text-h4 text-ink">{r.title}</h3>
                    <div className="mt-6 flex flex-wrap items-center gap-6"><Badge tone="confirmed">{t(`kb.kind.${r.kind}`)}</Badge>{!r.enabled && <Badge tone="unknown">{t("kb.off")}</Badge>}{r.tags.map((x) => <Badge key={x}>{x}</Badge>)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-8">
                    <label className="flex items-center gap-8 font-sans text-caption text-ink max-sm:min-h-44"><input type="checkbox" checked={r.enabled} onChange={() => toggle(r)} className="h-18 w-18 accent-[var(--pine-2)]" />{t("kb.enabled")}</label>
                    <Button variant="ghost" onClick={() => { setSaveError(null); setDraft({ id: r.id, title: r.title, body: r.body, kind: r.kind, tags: r.tags.join(", "), enabled: r.enabled }); }}>{t("kb.edit")}</Button>
                    <Button variant="ghost" onClick={() => remove(r)}>{t("kb.delete")}</Button>
                  </div>
                </div>
                <p className="m-0 mt-10 line-clamp-4 whitespace-pre-wrap break-words font-sans text-body-s text-dim-2">{r.body}</p>
              </Panel>
            </li>))}
        </ul>)}
      <Modal open={!!draft} onClose={() => setDraft(null)} triggerRef={addRef} title={draft?.id ? t("kb.edit_title") : t("kb.add")} className="max-w-[560px]"
        footer={<><Button type="button" variant="ghost" onClick={() => setDraft(null)}>{t("common.cancel")}</Button><Button type="submit" form="kb-form" disabled={busy || !draft?.title.trim() || !draft?.body.trim()}>{t("kb.save")}</Button></>}>
        {draft && (
          <form id="kb-form" onSubmit={save} className="flex flex-col gap-14">
            <Field id="kb-title" label={t("kb.field.title")}><Input id="kb-title" maxLength={160} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field id="kb-body" label={t("kb.field.body")} helper={t("kb.helper")}><Textarea id="kb-body" rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></Field>
            <div className="grid gap-14 sm:grid-cols-2">
              <Field id="kb-kind" label={t("kb.field.kind")}><Select id="kb-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as KbKind })}>
                <option value="rule">{t("kb.kind.rule")}</option><option value="protocol">{t("kb.kind.protocol")}</option><option value="note">{t("kb.kind.note")}</option></Select></Field>
              <Field id="kb-tags" label={t("kb.field.tags")} helper={t("kb.tags_help")}><Input id="kb-tags" value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-10 font-sans text-body-s"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} className="h-18 w-18 accent-[var(--pine-2)]" />{t("kb.enabled")}</label>
            {saveError && <Notice title={saveError} />}
          </form>)}
      </Modal>
    </div>
  );
}

function Cases() {
  const { t, err, lang } = useT();
  const { schedule, pendingIds } = useDelayedCommit();
  const [rows, setRows] = useState<KbCase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    api<KbCase[]>("/api/kb/cases").then((r) => setRows(r.data)).catch((x) => setError(err(x)));
  }, [err]);
  useEffect(() => { load(); }, [load]);
  const remove = (c: KbCase) => schedule(`case-${c.id}`, {
    message: t("kb.case_deleted"),
    run: async () => { try { await api(`/api/kb/cases/${c.id}`, { method: "DELETE" }); } catch (x) { setError(err(x)); } load(); },
  });
  const visible = (rows ?? []).filter((c) => !pendingIds.includes(`case-${c.id}`));
  return (
    <div>
      <Notice tone="quiet" role="status" title={t("kb.cases_note_title")} body={t("kb.cases_note")} className="mb-22" />
      {error && <div className="mb-22"><ErrorNote message={error} onRetry={load} /></div>}
      {!rows && !error && <Panel aria-busy="true"><Skeleton className="h-[72px] w-full" /></Panel>}
      {rows && visible.length === 0 && <Panel><EmptyState title={t("kb.cases_empty")} body={t("kb.cases_empty_body")} icon="consult" /></Panel>}
      {visible.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-14 p-0">
          {visible.map((c) => (
            <li key={c.id}>
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-10">
                  <span className="flex flex-wrap items-center gap-8"><Badge tone="draft"><Icon name="clock" size={11} />{t("kb.learned")}</Badge><span className="font-sans text-caption text-dim-2">{fmtDate(c.created_at, lang, { day: "numeric", month: "short", year: "numeric" })}</span></span>
                  <Button variant="ghost" onClick={() => remove(c)}>{t("kb.delete")}</Button>
                </div>
                {(() => {
                  const sm = typeof c.summary === "object" && c.summary ? c.summary : null;
                  const rows = sm ? ([["kb.case.problem", sm.problem], ["kb.case.diagnosis", sm.diagnosis], ["kb.case.medicines", sm.medicines], ["kb.case.advice", sm.advice], ["kb.case.follow_up", sm.follow_up]] as const).filter(([, v]) => list(v)) : [];
                  return rows.length > 0 ? (
                    <dl className="m-0 mt-10 grid gap-x-18 gap-y-6 font-sans text-body-s sm:grid-cols-[auto_1fr]">
                      {rows.map(([k, v]) => (<div key={k} className="contents"><dt className="text-dim-2">{t(k)}</dt><dd className="m-0 break-words text-ink">{list(v)}</dd></div>))}
                    </dl>
                  ) : <p className="m-0 mt-10 break-words font-sans text-body-s text-ink">{typeof c.summary === "string" ? c.summary : c.text}</p>;
                })()}
              </Panel>
            </li>))}
        </ul>)}
    </div>
  );
}

function Knowledge() {
  const { t } = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const tab = sp.get("tab") === "cases" ? "cases" : "rules";
  const go = (x: "rules" | "cases") => router.replace(x === "rules" ? path : `${path}?tab=cases`, { scroll: false });
  return (
    <div>
      <PageHeader title={t("nav.knowledge")} purpose={t("kb.purpose")} />
      <div role="tablist" aria-label={t("nav.knowledge")} className="mb-22 flex gap-6 overflow-x-auto rounded-pill border-panel border-ink p-2 sm:inline-flex">
        {(["rules", "cases"] as const).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => go(x)}
            className={cn("whitespace-nowrap rounded-pill px-18 py-8 font-sans text-body-s transition-colors duration-hover ease-out max-sm:min-h-44", tab === x ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>{t(`kb.tab.${x}`)}</button>))}
      </div>
      <div role="tabpanel">{tab === "rules" ? <Rules /> : <Cases />}</div>
      <Helper className="mt-26 max-w-[70ch]">{t("kb.safety_note")}</Helper>
    </div>
  );
}

export default function KnowledgePage() { return <Suspense fallback={null}><Knowledge /></Suspense>; }
