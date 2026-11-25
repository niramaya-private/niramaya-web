"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { LANGUAGES, useT, type Lang } from "@/i18n";
import type { User } from "@/lib/types";
import { type AppRoute, ShortcutHint } from "@/components/app/shortcuts";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { Icon } from "@/components/app/icons";
import { RailLink } from "./RailLink";

/**
 * The ink rail: brand, three groups of screens (Money, Plan, Grow), Settings
 * and the person's own chip. One component for the desktop rail and the phone
 * sheet. A single pill slides behind the current row (transform and height
 * only, measured from refs, so nothing in the layout moves).
 */

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Rail({
  pathname,
  user,
  routes,
  activeConsults,
  onNavigate,
  onSignOut,
  showBell = false,
}: {
  pathname: string;
  user: User;
  routes: AppRoute[];
  /** Conversations still being heard: the count beside Consults. */
  activeConsults: number;
  onNavigate?: () => void;
  onSignOut: () => void;
  /** The desktop rail carries the bell; the phone sheet does not, its top bar already does. */
  showBell?: boolean;
}) {
  const { t, lang, setLang } = useT();
  const groups = Array.from(new Set(routes.map((r) => r.groupKey)));

  const rootRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null);
  const [instant, setInstant] = useState(true);

  const measure = useCallback(() => {
    const root = rootRef.current;
    const el = root?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!root || !el || el.offsetHeight === 0) {
      setPill(null);
      return;
    }
    // Rows are `position: relative` descendants of `root`, so offsetTop chains to it.
    let y = 0;
    let node: HTMLElement | null = el;
    while (node && node !== root) {
      y += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    setPill({ y, h: el.offsetHeight });
  }, []);

  useIsoLayoutEffect(() => {
    measure();
  }, [measure, pathname]);

  // The first placement must not slide in from the top; later ones do.
  useEffect(() => {
    const id = requestAnimationFrame(() => setInstant(false));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setInstant(true);
      measure();
      requestAnimationFrame(() => setInstant(false));
    });
    ro.observe(root);
    // Web fonts landing after first paint change the height of the blocks above the links
    // without resizing the rail itself, so watch every block too.
    for (const child of Array.from(root.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [measure]);

  const row = (item: AppRoute) => (
    <li key={item.href}>
      <RailLink
        href={item.href}
        label={t(item.labelKey)}
        icon={item.icon}
        shortcutKey={item.key}
        current={isCurrent(pathname, item.href)}
        waiting={item.href === "/consults" ? activeConsults : 0}
        pillOff={!pill}
        onNavigate={onNavigate}
      />
    </li>
  );

  const who = user.name ?? user.identifier;
  const initial = (who.trim()[0] ?? "?").toUpperCase();
  const selectId = `lang-${onNavigate ? "sheet" : "rail"}`;

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-full flex-1 flex-col gap-[clamp(18px,3.4vh,30px)]"
    >
      <span
        aria-hidden="true"
        className="rail-pill"
        data-ready={pill ? "true" : undefined}
        data-instant={instant ? "true" : undefined}
        style={pill ? { transform: `translateY(${pill.y}px)`, height: pill.h } : undefined}
      />

      <div className="flex items-center justify-between gap-12 px-12">
        <p className="m-0 flex items-center gap-8 font-disp text-[clamp(24px,3.6vh,28px)] font-extrabold leading-none tracking-disp">
          <span
            aria-hidden="true"
            className="grid h-[16px] w-[16px] flex-none grid-cols-2 gap-2 max-[700px]:hidden"
          >
            <b className="rounded-full bg-bucket-fixed" />
            <b className="rounded-full bg-bucket-invest" />
            <b className="rounded-full bg-bucket-savings" />
            <b className="rounded-full bg-bucket-guiltfree" />
          </span>
          Niramaya
        </p>
        {showBell ? <NotificationsBell /> : null}
      </div>

      <nav aria-label={t("nav.primary")} className="flex flex-col gap-[clamp(16px,3vh,26px)]">
        {groups.map((group) => (
          <div key={group}>
            <h6 className="rail-group-title">{t(group)}</h6>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {routes.filter((r) => r.groupKey === group).map(row)}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-[clamp(10px,1.8vh,16px)] border-t-hair border-rule pt-[clamp(10px,1.8vh,16px)]">
        <div>
          <label htmlFor={selectId} className="rail-group-title block">
            {t("nav.language")}
          </label>
          <span className="relative mt-6 block">
            <select
              id={selectId}
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="tap w-full appearance-none rounded-pill border-hair border-rule bg-transparent py-8 pl-12 pr-32 font-sans text-caption text-ink"
            >
              {Object.entries(LANGUAGES).map(([k, v]) => (
                <option key={k} value={k} className="text-ink">
                  {v}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={14} className="pointer-events-none absolute right-12 top-1/2 -translate-y-1/2 text-ink" />
          </span>
        </div>
        <div className="rounded-[18px] bg-[color-mix(in_srgb,var(--rail-wash)_55%,transparent)] p-14">
          <div className="flex items-center gap-12">
            <span
              aria-hidden="true"
              className="grid h-[40px] w-[40px] flex-none place-items-center rounded-full bg-bucket-guiltfree font-disp text-body font-extrabold text-on-bucket"
            >
              {initial}
            </span>
            <p
              className="m-0 min-w-0 flex-1 break-words font-disp text-body font-extrabold leading-[1.1] tracking-disp text-ink"
              title={user.identifier}
            >
              {who}
            </p>
          </div>
          <div className="mt-14 flex items-center gap-10">
            <button
              type="button"
              onClick={onSignOut}
              className="tap inline-flex min-h-[34px] flex-1 items-center justify-center whitespace-nowrap rounded-pill border-hair border-rule bg-transparent px-10 py-6 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:border-ink "
            >
              {t("nav.signout")}
            </button>
            <ShortcutHint variant="pill" className="max-[760px]:hidden" />
          </div>
        </div>
      </div>
    </div>
  );
}
