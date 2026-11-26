"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/i18n";
import { Button } from "@/components/ui";
import { Avatar, Modal } from "@/components/app/primitives";
import { lasted, minutesOf, type Item } from "./data";

/** The consult happening now: who, for how long, and the two things to do with it. */
export function NowCard({ item, onEnded }: { item: Item; onEnded: () => void }) {
  const { t, err } = useT();
  const [, tick] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(id); }, []);

  async function end() {
    setBusy(true); setError(null);
    try { await api(`/api/consults/${item.id}/end`, { method: "POST" }); setConfirm(false); onEnded(); }
    catch (x) { setError(err(x)); } finally { setBusy(false); }
  }
  const about = item.complaints.join(", ");
  return (
    <section aria-label={t("consults.now")} className="mb-26 flex flex-wrap items-center justify-between gap-x-22 gap-y-14 rounded-card border-hair border-[color-mix(in_srgb,var(--pine-2)_18%,transparent)] bg-[linear-gradient(160deg,var(--hero-field)_0%,var(--ink-wash)_70%,var(--surface)_140%)] p-22">
      <div className="flex min-w-0 items-center gap-18">
        <Avatar name={item.patient_name ?? "?"} seed={item.patient_id} size={64} />
        <div className="min-w-0">
          <p className="m-0 flex items-center gap-8 font-sans text-caption font-semibold text-pine"><span aria-hidden className="block h-[8px] w-[8px] rounded-pill bg-pine-2" />{t("consults.now")}</p>
          <h2 className="m-0 mt-2 truncate font-serif text-[28px] font-medium leading-[1.15] text-ink">{item.patient_name ?? "?"}</h2>
          <p className="m-0 mt-2 font-sans text-body-s text-dim-2">{t("consults.open_for", { d: lasted(minutesOf(item)) })}{about ? ` · ${about}` : ""}</p>
        </div>
      </div>
      <div className="flex items-center gap-10">
        <Button variant="ghost" className="bg-surface" onClick={() => setConfirm(true)}>{t("desk.end")}</Button>
        <Link href={`/consults/${item.id}`} className="inline-flex items-center justify-center rounded-pill bg-ink px-32 py-14 font-sans text-body font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("desk.resume")}</Link>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("desk.end_title")} className="max-w-[440px]"
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>{t("common.cancel")}</Button><Button disabled={busy} onClick={() => void end()}>{t("desk.end_go")}</Button></>}>
        <p className="m-0 font-sans text-body text-ink">{t("desk.end_body", { name: item.patient_name ?? "?", time: lasted(minutesOf(item)) })}</p>
        {error && <p role="alert" className="m-0 mt-12 font-sans text-caption text-alert">{error}</p>}
      </Modal>
    </section>
  );
}
