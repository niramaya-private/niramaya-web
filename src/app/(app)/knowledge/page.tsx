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
import { Icon } from "@/components/app/icons";
import { EmptyBox, FilterChip, PageHeader, PageShell, PillTabs, SearchField, Skeleton, Stack } from "@/components/app/primitives";
import { CaseCard } from "./_components/CaseCard";
import { BLANK, RuleEditor, type Draft } from "./_components/RuleEditor";
import { RuleCard } from "./_components/RuleCard";
import { DescribeRule } from "./_components/DescribeRule";

const GRID = "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-24 p-0";

function CardSkeletons() {
  return <ul className={GRID} aria-busy="true">{[0, 1, 2].map((i) => <li key={i}><Skeleton className="h-card w-full rounded-panel" /></li>)}</ul>;
}

const Empty = EmptyBox;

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

  const statsLine = [`${liveRules.filter((r) => r.enabled).length} ${t("kb.stat.active")}`, `${liveCases.length} ${t("kb.stat.cases")}`, `${lastEdit ? timeAgo(lastEdit, lang) : "–"} ${t("kb.stat.edited")}`].join(" · ");

  return (
    <PageShell width="reading">
      <PageHeader title={t("nav.knowledge")} meta={<>{t("kb.purpose")}<span className="mt-4 block">{statsLine}</span></>}
        actions={<Button ref={addRef} size="default" onClick={() => openEditor(BLANK)}><Icon name="plus" size={16} />{t("kb.add")}</Button>} />
      <Stack>
        {tab === "rules" && <DescribeRule onSaved={loadRules} />}

        <div className="flex flex-col gap-12">
          <div className="flex flex-wrap items-center gap-16">
            <PillTabs label={t("nav.knowledge")} value={tab} onChange={(x) => setParam("tab", x === "rules" ? null : x)} items={(["rules", "cases"] as const).map((x) => ({ value: x, label: t(`kb.tab.${x}`) }))} />
            <SearchField label={t("kb.search")} value={q} onChange={(v) => setParam("q", v || null)} />
            {tab === "rules" && (
              <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("kb.field.kind")}>
                {([null, "rule", "protocol", "note"] as const).map((k) => <li key={k ?? "all"}><FilterChip active={kind === k} onClick={() => setParam("kind", k)}>{k ? t(`kb.kind.${k}`) : t("kb.tags_all")}</FilterChip></li>)}
                {([["1", "kb.enabled"], ["0", "kb.off"]] as const).map(([v, k]) => <li key={v}><FilterChip active={sp.get("on") === v} onClick={() => setParam("on", sp.get("on") === v ? null : v)}>{t(k)}</FilterChip></li>)}
              </ul>)}
          </div>
          {tab === "rules" && topTags.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-8 p-0" aria-label={t("kb.field.tags")}>
              <li><FilterChip active={!tag} onClick={() => setParam("tag", null)}>{t("kb.tags_all")}</FilterChip></li>
              {topTags.map((x) => <li key={x}><FilterChip active={tag === x} onClick={() => setParam("tag", tag === x ? null : x)}>{x}</FilterChip></li>)}
            </ul>)}
        </div>

        {error && <ErrorNote message={error} onRetry={() => { loadRules(); loadCases(); }} />}

      {tab === "rules" ? (
        rules === null && !error ? <CardSkeletons /> : liveRules.length === 0 ? (
          <Empty title={t("kb.empty_title")} body={t("kb.empty")} action={<Button onClick={() => openEditor(BLANK)}><Icon name="plus" size={15} />{t("kb.add")}</Button>} />
        ) : shownRules.length === 0 ? (
          <Empty title={t("kb.no_match")} />
        ) : (
          <ul className={GRID}>
            <li>
              <button type="button" onClick={() => openEditor(BLANK)} className="flex h-full min-h-card w-full flex-col items-center justify-center gap-8 rounded-panel border-hair border-dashed border-pine-2 bg-[color-mix(in_srgb,var(--hero-field)_50%,transparent)] p-24 text-center transition-colors duration-hover ease-out hover:bg-hero-field">
                <span className="grid h-44 w-44 place-items-center rounded-pill bg-surface text-pine"><Icon name="plus" size={18} /></span>
                <span className="font-serif text-h3 font-medium text-ink">{t("kb.add")}</span>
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
            <ul className={GRID}>{shownCases.map((c) => <li key={c.id} id={`case-${c.id}`} className={cn("rounded-panel transition-shadow duration-modal ease-out", flash === c.id && "shadow-overlay")}><CaseCard c={c} onDelete={() => removeCase(c)} /></li>)}</ul>)}
        </>)}

      </Stack>

      <RuleEditor draft={draft} onChange={setDraft} onClose={() => setDraft(null)} onSave={() => void save()} busy={busy} error={saveError} triggerRef={addRef} />
    </PageShell>
  );
}


export default function KnowledgePage() { return <Suspense fallback={null}><Knowledge /></Suspense>; }
