"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useT } from "@/i18n";
import type { User } from "@/lib/types";
import { type AppRoute, ShortcutHint } from "@/components/app/shortcuts";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { Icon } from "@/components/app/icons";
import { Mark } from "@/components/art/mark";
import { AboutButton } from "./About";
import { LanguageMenu } from "./LanguageMenu";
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
  badges = {},
  onNavigate,
  onSignOut,
  showBell = false,
}: {
  pathname: string;
  user: User;
  routes: AppRoute[];
  /** Conversations still being heard: the count beside Consults. */
  activeConsults: number;
  /** Waiting counts by route, for the screens other than Consults. */
  badges?: Record<string, number>;
  onNavigate?: () => void;
  onSignOut: () => void;
  /** The desktop rail carries the bell; the phone sheet does not, its top bar already does. */
  showBell?: boolean;
}) {
  const { t } = useT();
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
        waiting={item.href === "/consults" ? activeConsults : badges[item.href] ?? 0}
        pillOff={!pill}
        onNavigate={onNavigate}
      />
    </li>
  );

  const who = user.name ?? user.identifier;
  const initial = (who.trim()[0] ?? "?").toUpperCase();

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-full flex-1 flex-col gap-24"
    >
      <span
        aria-hidden="true"
        className="rail-pill"
        data-ready={pill ? "true" : undefined}
        data-instant={instant ? "true" : undefined}
        style={pill ? { transform: `translateY(${pill.y}px)`, height: pill.h } : undefined}
      />

      <div className="flex items-center justify-between gap-12 px-12">
        <p className="m-0 flex items-center gap-8 font-serif text-h4 font-medium leading-none tracking-disp">
          <Mark size={28} className="flex-none" />
          Niramaya
        </p>
        {showBell ? <NotificationsBell /> : null}
      </div>

      <nav aria-label={t("nav.primary")} className="flex flex-col gap-24">
        {groups.map((group) => (
          <div key={group}>
            <h6 className="rail-group-title">{t(group)}</h6>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {routes.filter((r) => r.groupKey === group).map(row)}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-12 border-t-hair border-rule pt-12">
        <div className="rounded-lg bg-[color-mix(in_srgb,var(--rail-wash)_55%,transparent)] p-16">
          <div className="flex items-center gap-12">
            <span
              aria-hidden="true"
              className="grid h-40 w-40 flex-none place-items-center rounded-full bg-mint font-sans text-body font-semibold text-on-bucket"
            >
              {initial}
            </span>
            <p
              className="m-0 min-w-0 flex-1 break-words font-sans text-body font-semibold leading-tight text-ink"
              title={user.identifier}
            >
              {who}
            </p>
          </div>
          <div className="mt-16 flex items-center gap-8">
            <button
              type="button"
              onClick={onSignOut}
              className="tap inline-flex min-h-32 flex-1 items-center justify-center whitespace-nowrap rounded-pill border-hair border-rule bg-transparent px-12 py-8 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:border-ink "
            >
              {t("nav.signout")}
            </button>
            <LanguageMenu />
            <AboutButton />
            <ShortcutHint variant="pill" />
          </div>
        </div>
      </div>
    </div>
  );
}
