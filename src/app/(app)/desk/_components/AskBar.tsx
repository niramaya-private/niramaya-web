"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";

const CHIPS = ["desk.ask.c1", "desk.ask.c2", "desk.ask.c3"];

/** Docked at the bottom centre of the desk: ask Nirmaya anything. Sending opens the assistant with the question already running. */
export function AskBar() {
  const { t } = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  const go = (text: string) => {
    const message = text.trim();
    if (message) router.push(`/assistant?q=${encodeURIComponent(message)}&auto=1`);
  };
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg from-55% to-transparent px-44 pb-22 pt-44 lg:left-rail">
      <div className="pointer-events-auto mx-auto w-full max-w-[760px] rounded-[28px] border-hair border-line bg-surface shadow-[0_18px_40px_-22px_rgb(4_33_29/0.4)] transition-[border-color,box-shadow] duration-hover ease-out focus-within:border-pine-2 focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--mint)_38%,transparent),0_18px_40px_-22px_rgb(4_33_29/0.4)]">
        <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex items-center gap-10 py-8 pl-22 pr-8">
          <input data-bare id="desk-ask" data-primary-search value={q} onChange={(e) => setQ(e.target.value)} maxLength={500}
            aria-label={t("desk.ask.label")} placeholder={t("desk.ask.placeholder")}
            className="min-w-0 flex-1 bg-transparent py-6 font-sans text-body text-ink placeholder:text-dim focus-visible:outline-none" />
          <button type="submit" disabled={!q.trim()} aria-label={t("desk.ask.send")}
            className="grid h-[40px] w-[40px] flex-none place-items-center rounded-pill bg-ink text-bg transition-colors duration-hover ease-out hover:bg-pine disabled:cursor-default disabled:opacity-[.35]">
            <Icon name="arrowUp" size={18} />
          </button>
        </form>
        <ul className="m-0 flex list-none flex-wrap gap-8 border-t border-rule px-14 py-10">
          {CHIPS.map((k) => (
            <li key={k}>
              <button type="button" onClick={() => go(t(k))}
                className="rounded-pill border-hair border-rule bg-transparent px-12 py-4 font-sans text-caption font-medium text-ink transition-colors duration-hover ease-out hover:border-pine-2 hover:bg-ink-wash">{t(k)}</button>
            </li>))}
        </ul>
      </div>
    </div>
  );
}
