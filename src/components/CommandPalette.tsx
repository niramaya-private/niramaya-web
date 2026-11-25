"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { DoctorPatient } from "@/lib/types";
import { useT } from "@/i18n";

export interface Dest { href: string; label: string; key?: string }

/** Ctrl or Cmd K opens it. "g" then a letter jumps to a page. Patients are the ones who have given access right now. */
export function CommandPalette({ pages, open, setOpen }: { pages: Dest[]; open: boolean; setOpen: (v: boolean) => void }) {
  const { t } = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [patients, setPatients] = useState<DoctorPatient[]>([]);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName) || tgt.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); return; }
      if (e.key === "Escape" && open) { setOpen(false); return; }
      if (typing || open || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "g") { g = Date.now(); return; }
      if (g && Date.now() - g < 1200) { const d = pages.find((p) => p.key === e.key); g = 0; if (d) router.push(d.href); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pages, router, setOpen]);

  useEffect(() => {
    if (!open) return;
    setQ(""); setSel(0); setTimeout(() => input.current?.focus(), 0);
    api<DoctorPatient[]>("/api/doctor/patients").then((r) => setPatients(r.data)).catch(() => setPatients([]));
  }, [open]);

  const items = useMemo(() => {
    const n = q.trim().toLowerCase();
    const a = pages.map((p) => ({ id: p.href, label: p.label, hint: p.key ? `g ${p.key}` : "", href: p.href, group: t("palette.pages") }));
    const b = patients.map((p) => ({ id: p.id, label: p.name ?? p.id.slice(0, 8), hint: t("palette.patient"), href: `/patients/${p.id}`, group: t("palette.patients") }));
    return [...a, ...b].filter((i) => !n || i.label.toLowerCase().includes(n));
  }, [q, pages, patients, t]);
  useEffect(() => { setSel(0); }, [q]);

  if (!open) return null;
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-[15vh]" onMouseDown={() => setOpen(false)}>
      <div role="dialog" aria-label={t("nav.search")} className="anim-rise w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("nav.search")} aria-label={t("nav.search")}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === "Enter" && items[sel]) go(items[sel].href);
          }}
          className="h-12 w-full border-b border-line bg-transparent px-4 text-sm outline-none" />
        <ul role="listbox" className="max-h-72 overflow-auto py-1">
          {items.length === 0 && <li className="px-4 py-3 text-sm text-muted">{t("palette.none")}</li>}
          {items.map((i, idx) => (
            <li key={i.id} role="option" aria-selected={idx === sel}>
              <button type="button" onMouseEnter={() => setSel(idx)} onClick={() => go(i.href)}
                className={`flex w-full items-center justify-between px-4 py-2 text-left text-sm ${idx === sel ? "bg-neem-50 text-neem-700" : ""}`}>
                <span>{i.label}</span><span className="font-data text-xs text-muted">{i.hint}</span>
              </button>
            </li>))}
        </ul>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">{t("palette.help")}</p>
      </div>
    </div>
  );
}
