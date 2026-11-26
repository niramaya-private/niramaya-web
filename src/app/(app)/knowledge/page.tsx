"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useDelayedCommit } from "@/lib/use-delayed-commit";
import type { KbCase, KbEntry } from "@/lib/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button, ErrorNote } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { Nirmaya } from "@/components/mascot/Nirmaya";
import { Icon } from "@/components/app/icons";
import { appendText, DictateButton } from "@/components/app/DictateButton";
import { Helper, Skeleton } from "@/components/app/primitives";
import { CaseCard } from "./_components/CaseCard";
import { BLANK, RuleEditor, type Draft } from "./_components/RuleEditor";
import { RuleCard } from "./_components/RuleCard";
import { DescribeRule } from "./_components/DescribeRule";

const GRID = "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-18 p-0";
const chip = (on: boolean) => cn("rounded-pill border-hair px-14 py-6 font-sans text-caption font-medium transition-colors duration-hover ease-out", on ? "border-transparent bg-ink text-bg" : "border-rule bg-surface text-ink hover:border-pine-2 hover:bg-ink-wash");

function CardSkeletons() {
  return <ul className={GRID} aria-busy="true">{[0, 1, 2].map((i) => <li key={i}><Skeleton className="h-[236px] w-full rounded-panel" /></li>)}</ul>;
}

function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-card border-hair border-dashed border-line px-22 py-44 text-center">
      <Nirmaya state="idle" size={96} />
      <p className="m-0 mt-14 font-serif text-h3 font-medium text-ink">{title}</p>
      {body && <Helper className="mt-6 max-w-[52ch]">{body}</Helper>}
      {action && <div className="mt-18">{action}</div>}
    </div>
  );
}

function Knowledge() {
  const { t, err, lang } = useT();
  const { showToast } = useToast();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const tab = sp.get("tab") === "cases" ? "cases" : "rules";
  const tag = sp.get("tag");
  const kind = (["rule", "protocol", "note"] as const).find((k) => k === sp.get("kind")) ?? null;
  const onOff = sp.get("on") === "1" ? true : sp.get("on") === "0" ? false : null;
  const q = sp.get("q") ?? "";
  const { schedule, pendingIds } = useDelayedCommit();
  const [rules, setRules] = useState<KbEntry[] | null>(null);
  const [cases, setCases] = useState<KbCase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    if (k === "tab") { n.delete("tag"); n.delete("q"); n.delete("kind"); n.delete("on"); }
    router.replace(n.toString() ? `${path}?${n}` : path, { scroll: false });
  };

  const loadRules = useCallback(() => { api<KbEntry[]>("/api/kb").then((r) => { setRules(r.data); setError(null); }).catch((x) => setError(err(x))); }, [err]);
  const loadCases = useCallback(() => { api<KbCase[]>("/api/kb/cases").then((r) => { setCases(r.data); setError(null); }).catch((x) => setError(err(x))); }, [err]);
  useEffect(() => { loadRules(); loadCases(); }, [loadRules, loadCases]);

  async function save() {
    if (!draft) return;
    setBusy(true); setSaveError(null);
    const payload = { title: draft.title.trim(), body: draft.body.trim(), kind: draft.kind, tags: draft.tags.split(",").map((x) => x.trim()).filter(Boolean), enabled: draft.enabled };
    try {
      if (draft.id) await api(`/api/kb/${draft.id}`, { method: "PATCH", body: payload });
      else await api("/api/kb", { body: payload });
      showToast(t("kb.saved"), "success");
      setDraft(null); loadRules();
    } catch (x) { setSaveError(err(x)); } finally { setBusy(false); }
  }
  async function toggle(r: KbEntry) {
    setRules((p) => p?.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)) ?? p);
    try { await api(`/api/kb/${r.id}`, { method: "PATCH", body: { enabled: !r.enabled } }); } catch (x) { setError(err(x)); loadRules(); }
  }
  const removeRule = (r: KbEntry) => schedule(`kb-${r.id}`, {
    message: t("kb.deleted", { title: r.title }),
    run: async () => { try { await api(`/api/kb/${r.id}`, { method: "DELETE" }); } catch (x) { setError(err(x)); } loadRules(); },
  });
  const removeCase = (c: KbCase) => schedule(`case-${c.id}`, {
    message: t("kb.case_deleted"),
    run: async () => { try { await api(`/api/kb/cases/${c.id}`, { method: "DELETE" }); } catch (x) { setError(err(x)); } loadCases(); },
  });
  const openEditor = (d: Draft) => { setSaveError(null); setDraft(d); };

  // A source badge in an answer links here: open that rule, or bring that learned case into view.
  const ruleId = sp.get("rule"), caseId = sp.get("case");
  useEffect(() => {
    if (!ruleId || !rules) return;
    const r = rules.find((x) => x.id === ruleId);
    if (r) openEditor({ id: r.id, title: r.title, body: r.body, kind: r.kind, tags: r.tags.join(", "), enabled: r.enabled });
    setParam("rule", null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruleId, rules]);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!caseId || !cases) return;
    setFlash(caseId);
    requestAnimationFrame(() => document.getElementById(`case-${caseId}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    const id = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(id);
  }, [caseId, cases]);

  const liveRules = useMemo(() => (rules ?? []).filter((r) => !pendingIds.includes(`kb-${r.id}`)), [rules, pendingIds]);
  const liveCases = useMemo(() => (cases ?? []).filter((c) => !pendingIds.includes(`case-${c.id}`)), [cases, pendingIds]);
  const needle = q.trim().toLowerCase();
  const shownRules = liveRules.filter((r) => (!tag || r.tags.includes(tag)) && (!kind || r.kind === kind) && (onOff === null || r.enabled === onOff) && (!needle || `${r.title} ${r.body} ${r.tags.join(" ")}`.toLowerCase().includes(needle)));
  const shownCases = liveCases.filter((c) => !needle || `${c.text ?? ""} ${typeof c.summary === "string" ? c.summary : JSON.stringify(c.summary ?? "")}`.toLowerCase().includes(needle));
  const topTags = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of liveRules) for (const x of r.tags) n.set(x, (n.get(x) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x]) => x);
  }, [liveRules]);
  const lastEdit = liveRules.reduce<string | null>((m, r) => (r.updated_at && (!m || r.updated_at > m) ? r.updated_at : m), null);

  const stat = (n: React.ReactNode, label: string) => <span className="flex items-baseline gap-8"><span className="font-sans text-h4 font-semibold text-ink">{n}</span><span className="font-sans text-caption text-dim-2">{label}</span></span>;

  return (
    <div className="mx-auto w-full max-w-[1360px]">
      <header className="mb-22 flex flex-wrap items-end justify-between gap-x-22 gap-y-14">
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-h1 text-ink">{t("nav.knowledge")}</h1>
          <p className="m-0 mt-6 max-w-[60ch] font-sans text-body text-dim-2">{t("kb.purpose")}</p>
        </div>
        <Button ref={addRef} size="default" onClick={() => openEditor(BLANK)}><Icon name="plus" size={15} />{t("kb.add")}</Button>
      </header>

      {tab === "rules" && <DescribeRule onSaved={loadRules} />}

      <div className="mb-26 flex flex-wrap items-center gap-x-32 gap-y-8 border-y border-rule py-14">
        {stat(liveRules.filter((r) => r.enabled).length, t("kb.stat.active"))}
        {stat(liveCases.length, t("kb.stat.cases"))}
        {stat(lastEdit ? timeAgo(lastEdit, lang) : "–", t("kb.stat.edited"))}
      </div>

      <div className="mb-22 flex flex-wrap items-center gap-14">
        <div role="tablist" aria-label={t("nav.knowledge")} className="inline-flex gap-4 rounded-pill border-hair border-line bg-surface p-4">
          {(["rules", "cases"] as const).map((x) => (
            <button key={x} role="tab" aria-selected={tab === x} onClick={() => setParam("tab", x === "rules" ? null : x)}
              className={cn("whitespace-nowrap rounded-pill px-18 py-8 font-sans text-body-s transition-colors duration-hover ease-out", tab === x ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:text-ink")}>{t(`kb.tab.${x}`)}</button>))}
        </div>
        <label className="relative block w-[min(320px,100%)]">
          <span className="sr-only">{t("kb.search")}</span>
          <Icon name="search" size={15} className="pointer-events-none absolute left-14 top-1/2 -translate-y-1/2 text-dim-2" />
          <input type="search" data-primary-search value={q} onChange={(e) => setParam("q", e.target.value || null)} placeholder={t("kb.search")}
            className="w-full rounded-pill border-hair border-line bg-surface py-8 pl-[40px] pr-[44px] font-sans text-body-s text-ink placeholder:text-dim focus-visible:border-pine-2" />
          <DictateButton className="absolute right-6 top-1/2 -translate-y-1/2" onText={(x) => setParam("q", appendText(q, x))} />
        </label>
        {tab === "rules" && (
          <ul className="m-0 flex list-none flex-wrap gap-6 p-0" aria-label={t("kb.field.kind")}>
            {([null, "rule", "protocol", "note"] as const).map((k) => <li key={k ?? "all"}><button type="button" aria-pressed={kind === k} onClick={() => setParam("kind", k)} className={chip(kind === k)}>{k ? t(`kb.kind.${k}`) : t("kb.tags_all")}</button></li>)}
            {([["1", "kb.enabled"], ["0", "kb.off"]] as const).map(([v, k]) => <li key={v}><button type="button" aria-pressed={sp.get("on") === v} onClick={() => setParam("on", sp.get("on") === v ? null : v)} className={chip(sp.get("on") === v)}>{t(k)}</button></li>)}
          </ul>)}
        {tab === "rules" && topTags.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-6 p-0" aria-label={t("kb.field.tags")}>
            <li><button type="button" aria-pressed={!tag} onClick={() => setParam("tag", null)} className={chip(!tag)}>{t("kb.tags_all")}</button></li>
            {topTags.map((x) => <li key={x}><button type="button" aria-pressed={tag === x} onClick={() => setParam("tag", tag === x ? null : x)} className={chip(tag === x)}>{x}</button></li>)}
          </ul>)}
      </div>

      {error && <div className="mb-22"><ErrorNote message={error} onRetry={() => { loadRules(); loadCases(); }} /></div>}

      {tab === "rules" ? (
        rules === null && !error ? <CardSkeletons /> : liveRules.length === 0 ? (
          <Empty title={t("kb.empty_title")} body={t("kb.empty")} action={<Button onClick={() => openEditor(BLANK)}><Icon name="plus" size={15} />{t("kb.add")}</Button>} />
        ) : shownRules.length === 0 ? (
          <Empty title={t("kb.no_match")} />
        ) : (
          <ul className={GRID}>
            <li>
              <button type="button" onClick={() => openEditor(BLANK)} className="flex h-full min-h-[236px] w-full flex-col items-center justify-center gap-10 rounded-panel border-hair border-dashed border-pine-2 bg-[color-mix(in_srgb,var(--hero-field)_50%,transparent)] p-22 text-center transition-colors duration-hover ease-out hover:bg-hero-field">
                <span className="grid h-[44px] w-[44px] place-items-center rounded-pill bg-surface text-pine"><Icon name="plus" size={18} /></span>
                <span className="font-serif text-[22px] font-medium text-ink">{t("kb.add")}</span>
                <span className="max-w-[26ch] font-sans text-caption text-dim-2">{t("kb.add_card_body")}</span>
              </button>
            </li>
            {shownRules.map((r) => (
              <li key={r.id}><RuleCard r={r} onToggle={() => void toggle(r)} onDelete={() => removeRule(r)}
                onEdit={() => openEditor({ id: r.id, title: r.title, body: r.body, kind: r.kind, tags: r.tags.join(", "), enabled: r.enabled })} /></li>))}
          </ul>)
      ) : (
        <>
          {cases === null && !error ? <CardSkeletons /> : liveCases.length === 0 ? <Empty title={t("kb.cases_empty")} body={t("kb.cases_empty_body")} /> : shownCases.length === 0 ? <Empty title={t("kb.no_match")} /> : (
            <ul className={GRID}>{shownCases.map((c) => <li key={c.id} id={`case-${c.id}`} className={cn("rounded-panel transition-shadow duration-modal ease-out", flash === c.id && "shadow-[0_0_0_3px_var(--mint)]")}><CaseCard c={c} onDelete={() => removeCase(c)} /></li>)}</ul>)}
        </>)}

      <RuleEditor draft={draft} onChange={setDraft} onClose={() => setDraft(null)} onSave={() => void save()} busy={busy} error={saveError} triggerRef={addRef} />
    </div>
  );
}

export default function KnowledgePage() { return <Suspense fallback={null}><Knowledge /></Suspense>; }
