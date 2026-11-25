"use client";
import Link from "next/link";
import { useT } from "@/i18n";

export function NotFoundBody() {
  const { t } = useT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-18 py-22 text-ink">
      <div className="flex max-w-[460px] flex-col items-start gap-14 rounded-card border-panel border-rule p-22">
        <span className="block font-num text-label uppercase text-dim">§ {t("error.not_found_kicker")}</span>
        <h1 className="m-0 font-disp text-h3 leading-[1.25] tracking-disp">{t("error.not_found_title")}</h1>
        <p className="m-0 font-sans text-caption leading-[1.45] text-dim-2">{t("error.not_found_body")}</p>
        <Link href="/desk" className="rounded-pill border-panel border-ink bg-ink px-22 py-10 font-sans text-caption font-semibold text-bg no-underline shadow-stamp">
          {t("error.go_desk")}
        </Link>
      </div>
    </main>
  );
}
