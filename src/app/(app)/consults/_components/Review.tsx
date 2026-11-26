"use client";
import Link from "next/link";
import { useT } from "@/i18n";
import { Avatar, SectionHead } from "@/components/app/primitives";
import { about, type Item } from "./data";

/** Finished consults whose notes or prescription are still a draft: the one thing the doctor must act on. */
export function ReviewList({ items }: { items: Item[] }) {
  const { t } = useT();
  if (items.length === 0) return null;
  return (
    <section aria-label={t("consults.review")}>
      <SectionHead title={t("consults.review")} caption={items.length} />
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {items.slice(0, 6).map((i) => (
          <li key={i.id} className="flex items-center gap-16 rounded-panel border-hair border-rule bg-surface px-16 py-12">
            <Avatar name={i.patient_name ?? "?"} seed={i.patient_id} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-sans text-body-s font-semibold text-ink">{i.patient_name ?? "?"}</span>
              <span className="block truncate font-sans text-caption text-dim-2">{about(i) || t("consults.no_notes")}</span>
            </span>
            <span className="flex-none font-sans text-caption text-dim-2">{i.notes === "draft" ? t("consults.notes_draft") : t("consults.rx_draft")}</span>
            <Link href={`/consults/${i.id}`} className="inline-flex h-32 flex-none items-center rounded-pill bg-ink px-16 font-sans text-caption font-semibold text-bg no-underline transition-colors duration-hover ease-out hover:bg-pine">{t("consults.review_go")}</Link>
          </li>))}
      </ul>
    </section>
  );
}
