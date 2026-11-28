"use client";
import Link from "next/link";
import { useT } from "@/i18n";

export function NotFoundBody() {
  const { t } = useT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-16 py-24 text-ink">
      <div className="flex max-w-narrow flex-col items-start gap-16 rounded-panel border-panel border-rule p-24">
        <span className="block font-num text-label uppercase text-dim-2">§ {t("error.not_found_kicker")}</span>
        <h1 className="m-0 font-serif text-h2">{t("error.not_found_title")}</h1>
        <p className="m-0 font-sans text-caption leading-normal text-dim-2">{t("error.not_found_body")}</p>
        <Link href="/desk" className="rounded-pill border-panel border-ink bg-ink px-24 py-12 font-sans text-caption font-semibold text-bg no-underline">
          {t("error.go_desk")}
        </Link>
      </div>
    </main>
  );
}
