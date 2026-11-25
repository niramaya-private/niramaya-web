"use client";

import { useEffect } from "react";
import Link from "next/link";

import { useT } from "@/i18n";
import { Notice } from "@/components/app/primitives";

/**
 * A screen that threw while rendering. Route-level, so the root layout (fonts, providers, toasts) is still intact
 * and "Try again" re-renders just the broken segment. Worded from the person's side: nothing they saved is gone.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  useEffect(() => {
    console.error(error); // still findable while debugging
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-18 py-22 text-ink">
      <Notice
        title={t("error.screen_title")}
        body={t("error.screen_body")}
        action={<Link href="/desk" className="rounded-xs font-sans text-caption text-ink underline underline-offset-[3px]">{t("error.go_desk")}</Link>}
        onRetry={reset}
      />
    </main>
  );
}
