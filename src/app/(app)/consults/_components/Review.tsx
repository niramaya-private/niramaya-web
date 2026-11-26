"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { Avatar } from "@/components/app/primitives";
import { about, type Item } from "./data";

/** Finished consults whose notes or prescription are still a draft: the one thing the doctor must act on. */
export function ReviewList({ items }: { items: Item[] }) {
  const { t } = useT();
  if (items.length === 0) return null;
  return (
    <section aria-label={t("consults.review")} className="mb-26">
      <h2 className="m-0 mb-10 flex items-center gap-8 font-sans text-body font-semibold text-ink">{t("consults.review")}<span className="rounded-pill bg-[var(--check-bg)] px-8 text-caption font-semibold text-caution">{items.length}</span></h2>
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {items.slice(0, 6).map((i) => (
          <li key={i.id} className="flex items-center gap-14 rounded-panel border-hair border-rule bg-surface px-18 py-12">
            <Avatar name={i.patient_name ?? "?"} seed={i.patient_id} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-sans text-body-s font-semibold text-ink">{i.patient_name ?? "?"}</span>
              <span className="block truncate font-sans text-caption text-dim-2">{about(i) || t("consults.no_notes")}</span>
            </span>
            <span className="hidden flex-none font-sans text-caption text-dim-2 md:block">{i.notes === "draft" ? t("consults.notes_draft") : t("consults.rx_draft")}</span>
            <Link href={`/consults/${i.id}`} className="inline-flex flex-none items-center rounded-pill bg-ink px-18 py-8 font-sans text-caption font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("consults.review_go")}</Link>
          </li>))}
      </ul>
    </section>
  );
}
