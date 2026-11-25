"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { cn } from "@/lib/utils";
import { describeShortcut } from "@/lib/shortcuts";
import type { User } from "@/lib/types";
import { Icon } from "@/components/app/icons";
import { Wordmark } from "@/components/app/wordmark";
import { Skeleton, useScrollLock } from "@/components/app/primitives";
import { APP_ROUTES, OpenPaletteButton, routesFor, ShortcutHint, ShortcutProvider, useShortcut, type AppRoute } from "@/components/app/shortcuts";
import { BellButton, NotificationsDrawer, useNotificationFeed } from "@/components/Notifications";

/**
 * The application shell.
 *
 * A dark rail beside a cream page. Routes sit in named groups, the bell and the signed-in person live in the rail,
 * and a hint at its foot says that `?` lists every shortcut. It gets NO entrance animation: a clinician opens
 * this screen every morning, and furniture that re-introduces itself daily is an irritation, not a delight.
 *
 * ONE SCROLLER PER BREAKPOINT. From `lg` up the shell is exactly the viewport and `<main>` scrolls on its own, which
 * keeps the rail fixed beside a long chart. Below `lg` the DOCUMENT scrolls and a sticky top bar carries the way
 * out, so the browser's own chrome can collapse on a phone.
 *
 * The routes and their `g` letters live in `components/app/shortcuts/nav.ts`: the rail, the palette and the
 * shortcuts read one list.
 */

function NavRow({ route, current, count, onNavigate }: { route: AppRoute; current: boolean; count?: number; onNavigate?: () => void }) {
  const { t } = useT();
  const label = t(route.labelKey);
  return (
    <Link
      href={route.href}
      aria-current={current ? "page" : undefined}
      title={`${label} (${describeShortcut(`g ${route.key}`, "other")})`}
      onClick={onNavigate}
      className={cn(
        "grid grid-cols-[30px_1fr_auto] items-center gap-12 rounded-pill py-6 pl-12 pr-12",
        "text-body-s no-underline transition-colors duration-hover ease-out",
        current ? "bg-bg font-semibold text-ink" : "ink-prose hover:bg-[color:var(--on-ink-hair)] hover:text-bg"
      )}
    >
      <Icon name={route.icon} size={17} />
      <span className="min-w-0 truncate">{label}</span>
      {count ? (
        <span className="rounded-pill bg-bucket-guiltfree px-8 py-2 font-num text-[10px] font-medium leading-none text-ink">{count}</span>
      ) : null}
    </Link>
  );
}

function Rail({
  pathname,
  user,
  routes,
  activeConsults,
  unread,
  onBell,
  onNavigate,
  onSignOut,
}: {
  pathname: string;
  user: User;
  routes: AppRoute[];
  activeConsults: number;
  unread: number;
  onBell: () => void;
  onNavigate?: () => void;
  onSignOut: () => void;
}) {
  const { t, lang, setLang } = useT();
  const groups = Array.from(new Set(routes.map((r) => r.groupKey)));
  const who = user.name ?? user.identifier;
  return (
    <>
      <div className="mb-26 flex items-center justify-between gap-12 pl-12">
        <Wordmark className="text-bg" />
        {user.role === "doctor" ? <BellButton unread={unread} onClick={onBell} /> : null}
      </div>

      <nav aria-label={t("nav.primary")} className="min-h-0 overflow-y-auto">
        {groups.map((group) => (
          <div key={group} className="mb-18">
            <p className="m-0 mb-6 pl-12 font-sans text-caption ink-micro">{t(group)}</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {routes.filter((r) => r.groupKey === group).map((route) => (
                <li key={route.href}>
                  <NavRow
                    route={route}
                    current={pathname === route.href || pathname.startsWith(`${route.href}/`)}
                    count={route.href === "/consults" ? activeConsults : undefined}
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto">
        <div className="border-t border-[color:var(--on-ink-hair)] pb-12 pt-14">
          <label htmlFor={`lang-${onNavigate ? "sheet" : "rail"}`} className="block pl-12 font-num text-micro uppercase tracking-micro ink-micro">
            {t("nav.language")}
          </label>
          <span className="relative mt-6 block">
            <select
              id={`lang-${onNavigate ? "sheet" : "rail"}`}
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="w-full appearance-none rounded-pill border-panel border-[color:var(--on-ink-hair)] bg-transparent py-8 pl-12 pr-32 font-sans text-caption text-bg"
            >
              {Object.entries(LANGUAGES).map(([k, v]) => (
                <option key={k} value={k} className="text-ink">{v}</option>
              ))}
            </select>
            <Icon name="chevronDown" size={14} className="pointer-events-none absolute right-12 top-1/2 -translate-y-1/2 text-bg" />
          </span>
        </div>

        <div className="border-t border-[color:var(--on-ink-hair)] pt-14">
          <div className="flex items-center gap-12 pl-12">
            <span aria-hidden className="grid h-[30px] w-[30px] flex-none place-items-center rounded-pill bg-bucket-guiltfree font-num text-caption font-medium uppercase text-ink">
              {who.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="m-0 truncate font-sans text-caption text-bg">{who}</p>
              <p className="m-0 font-num text-micro uppercase tracking-micro ink-micro">{t(`role.${user.role}`)}</p>
              <button
                type="button"
                onClick={onSignOut}
                className="mt-2 rounded-xs bg-transparent p-0 font-sans text-caption text-bg underline underline-offset-[3px] ink-prose transition-colors duration-hover ease-out hover:text-bg"
              >
                {t("nav.signout")}
              </button>
            </div>
          </div>
          <ShortcutHint className="mt-12 flex pl-12 ink-prose" />
        </div>
      </div>
    </>
  );
}

/** Wires the `n` key to the notification drawer. It lives inside the ShortcutProvider so it can register. */
function NotificationShortcut({ onToggle, label }: { onToggle: () => void; label: string }) {
  useShortcut("n", onToggle, { description: label, group: "" });
  return null;
}

export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { user, ready, signOut } = useAuth();
  const { t } = useT();
  const feed = useNotificationFeed();
  const [activeConsults, setActiveConsults] = useState(0);

  // Who may see which screen. A signed-out visit goes to the door; a person who is not staff is sent back to it with a note.
  const route = APP_ROUTES.find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
  const allowed = !!user && (user.role === "doctor" || user.role === "admin") && (!route || route.roles.includes(user.role));
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace(user.role === "admin" ? "/admin" : user.role === "doctor" ? "/desk" : "/login?notstaff=1");
  }, [ready, user, allowed, router]);

  // The count beside Consults: conversations still being heard.
  useEffect(() => {
    if (user?.role !== "doctor") return;
    api<unknown[]>("/api/consults?status=active").then((r) => setActiveConsults(r.data.length)).catch(() => setActiveConsults(0));
  }, [user?.role, pathname]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  // The drawer is a dialog like any other: the page behind it holds still.
  useScrollLock(sheetOpen);

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  // A closed drawer is only translated off screen, so `inert` takes its links out of the tab order and the
  // accessibility tree. React 18 does not know the attribute, so it is set on the node directly.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    if (sheetOpen) el.removeAttribute("inert");
    else el.setAttribute("inert", "");
  });

  // Escape closes it, and focus returns to the button that opened it.
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    sheetRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  if (!ready || !user || !allowed) {
    return (
      <div className="flex min-h-screen bg-bg">
        <aside className="hidden w-rail flex-none flex-col gap-14 bg-ink p-18 lg:flex">
          <Skeleton className="h-22 w-[110px] rounded-sm bg-[color:var(--on-ink-hair)]" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-chip w-full rounded-pill bg-[color:var(--on-ink-hair)] opacity-40" />
          ))}
        </aside>
        <main className="flex-1 p-32">
          <Skeleton className="h-[38px] w-[220px] rounded-sm" />
          <p role="status" className="sr-only">{t("common.loading")}</p>
        </main>
      </div>
    );
  }

  const routes = routesFor(user.role);
  const railProps = {
    pathname,
    user,
    routes,
    activeConsults,
    unread: feed.unread,
    onBell: feed.toggle,
    onSignOut: () => void signOut().then(() => router.replace("/login")),
  };

  return (
    <ShortcutProvider>
      <NotificationShortcut onToggle={feed.toggle} label={t("notif.title")} />
      <div className="relative flex min-h-screen flex-col bg-bg text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
        <a
          href="#main"
          className="sr-only font-sans text-caption font-semibold focus:not-sr-only focus:absolute focus:left-18 focus:top-18 focus:z-[60] focus:rounded-pill focus:border-panel focus:border-ink focus:bg-bg focus:px-18 focus:py-10 focus:text-ink focus:no-underline"
        >
          {t("nav.skip")}
        </a>

        {/* ── mobile top bar: sticky, so the only route out of the page is never carried off the top ── */}
        <header className="on-ink sticky top-0 z-30 flex h-[var(--app-bar-h)] flex-none items-center justify-between gap-12 bg-ink px-18 text-bg lg:hidden">
          <Wordmark className="text-bg" />
          <div className="flex items-center gap-10">
            <OpenPaletteButton className="border-[color:var(--on-ink-hair)] text-bg hover:bg-[color:var(--on-ink-hair)]" />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-controls="app-nav-sheet"
              className="grid h-44 w-44 place-items-center rounded-pill border-panel border-[color:var(--on-ink-hair)] bg-transparent text-bg transition-colors duration-hover ease-out hover:bg-[color:var(--on-ink-hair)]"
            >
              <Icon name="menu" size={20} title={t("nav.open")} />
            </button>
          </div>
        </header>

        {/* ── desktop rail ── */}
        <aside className="on-ink hidden w-rail flex-none flex-col overflow-y-auto bg-ink px-14 pb-18 pt-26 text-bg lg:flex">
          <Rail {...railProps} />
        </aside>

        {/* ── mobile sheet ── */}
        <div
          aria-hidden={!sheetOpen}
          className={cn(
            "fixed inset-0 z-40 bg-ink transition-opacity duration-drawer ease-drawer lg:hidden",
            sheetOpen ? "opacity-[.5]" : "pointer-events-none opacity-0"
          )}
          onClick={closeSheet}
        />
        <div
          id="app-nav-sheet"
          ref={sheetRef}
          role="dialog"
          aria-modal={sheetOpen || undefined}
          aria-label={t("nav.primary")}
          tabIndex={-1}
          className={cn(
            "on-ink fixed inset-y-0 left-0 z-50 flex w-[288px] flex-col overflow-y-auto bg-ink px-14 pb-18 pt-18 text-bg",
            "transition-[transform,visibility] duration-drawer ease-drawer lg:hidden motion-reduce:transition-none",
            sheetOpen ? "visible translate-x-0" : "invisible -translate-x-full"
          )}
        >
          <div className="mb-18 flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                closeSheet();
                menuButtonRef.current?.focus();
              }}
              className="grid h-44 w-44 place-items-center rounded-pill border-panel border-[color:var(--on-ink-hair)] bg-transparent text-bg"
            >
              <Icon name="close" size={16} title={t("nav.close")} />
            </button>
          </div>
          <Rail {...railProps} onNavigate={closeSheet} />
        </div>

        {/* ── the only thing that scrolls, from `lg` up ── */}
        <main id="main" className="flex min-w-0 flex-1 flex-col px-18 pb-26 pt-22 lg:overflow-y-auto lg:px-44 lg:pt-32">
          <div className="flex-1">{children}</div>
          <p className="m-0 mt-44 font-num text-micro uppercase tracking-micro text-dim">
            {t("app.disclaimer_short")} {t("app.disclaimer_tail")}
            <span className="sr-only"> v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
          </p>
        </main>

        <NotificationsDrawer events={feed.events} open={feed.open} onClose={feed.close} />
      </div>
    </ShortcutProvider>
  );
}
