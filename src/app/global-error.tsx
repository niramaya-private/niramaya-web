"use client";

import { useEffect } from "react";

import en from "@/i18n/en.json";
import "./globals.css";

/**
 * The root layout itself failed. This replaces the whole document, providers included, so it renders its own
 * <html> and <body> and reads the English catalogue directly: there is no language provider to ask.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center bg-bg px-18 py-22 text-ink">
          <div role="alert" className="flex max-w-[460px] flex-col items-start gap-14 rounded-card border-panel border-rule p-22">
            <span className="block font-num text-label uppercase text-dim">§ {en["error.global_kicker"]}</span>
            <h1 className="m-0 text-h3 font-semibold leading-[1.25]">{en["error.global_title"]}</h1>
            <p className="m-0 font-sans text-caption leading-[1.45] text-dim-2">{en["error.global_body"]}</p>
            <button type="button" onClick={reset} className="rounded-pill border-panel border-ink bg-ink px-22 py-10 font-sans text-caption font-semibold text-bg shadow-stamp">
              {en["common.retry"]}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
