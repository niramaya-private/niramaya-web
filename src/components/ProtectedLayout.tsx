"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/i18n";
import { applyTheme, readThemePreference } from "@/lib/theme";
import { useScrollRestore } from "@/lib/scroll-restore";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { NotificationFeedProvider } from "@/components/app/notification-feed";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { dialogProps, OVERLAY_Z, useOverlay } from "@/components/app/overlay";
import { Skeleton } from "@/components/app/primitives";
import { APP_ROUTES, OpenPaletteButton, routesFor, ShortcutProvider } from "@/components/app/shortcuts";
import { Rail } from "@/components/app/shell/Rail";

/**
 * The application shell: an ink rail beside a cream page, the same shell the finance product wears.
 *
 * ONE SCROLLER PER BREAKPOINT. At `lg` and up the shell is exactly the viewport and `<main>` scrolls on its own,
 * which keeps the rail fixed beside a long chart. THE SHELL IS `relative` ON PURPOSE: screen-reader-only labels
 * are `position: absolute`, and with no positioned ancestor they escape this shell's `overflow-hidden` and make
 * the DOCUMENT taller than the window. Below `lg` the DOCUMENT scrolls instead, and a sticky top bar carries the
 * way out, so the browser's own chrome can collapse on a phone.
 */
export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { user, ready, signOut } = useAuth();
  const { t } = useT();
  const [activeConsults, setActiveConsults] = useState(0);

  // The theme follows the system until a person picks one, and re-follows it when it changes.
  useEffect(() => {
    applyTheme(readThemePreference());
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(readThemePreference());
    query?.addEventListener?.("change", onChange);
    return () => query?.removeEventListener?.("change", onChange);
  }, []);

  // Who may see which screen. A signed-out visit goes to the door; a person who is not staff is sent back to it
  // with a note.
  const route = APP_ROUTES.find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
  const allowed = !!user && (user.role === "doctor" || user.role === "admin") && (!route || route.roles.includes(user.role));
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace(user.role === "admin" ? "/admin" : user.role === "doctor" ? "/desk" : "/login?notstaff=1");
  }, [ready, user, allowed, router]);

  useScrollRestore(Boolean(user && allowed));

  // The count beside Consults: conversations still being heard.
  useEffect(() => {
    if (user?.role !== "doctor") return;
    api<unknown[]>("/api/consults?status=active").then((r) => setActiveConsults(r.data.length)).catch(() => setActiveConsults(0));
  }, [user?.role, pathname]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useOverlay({ open: sheetOpen, onClose: closeSheet, panelRef: sheetRef, triggerRef: menuButtonRef, inertWhenClosed: true });

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  if (!ready || !user || !allowed) {
    return (
      <div className="flex min-h-screen bg-bg">
        <aside className="rail-surface hidden w-rail flex-none flex-col gap-14 p-18 lg:flex">
          <Skeleton className="h-22 w-[92px] rounded-sm" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-chip w-full rounded-pill opacity-20" />
          ))}
        </aside>
        <main className="flex-1 p-32">
          <Skeleton className="h-[38px] w-[220px] rounded-sm" />
          <p role="status" className="sr-only">{t("common.loading")}</p>
        </main>
      </div>
    );
  }

  const railProps = {
    pathname,
    user,
    routes: routesFor(user.role),
    activeConsults,
    onSignOut: () => void signOut().then(() => router.replace("/login")),
  };

  return (
    <NotificationFeedProvider>
      <ShortcutProvider>
        <div className="relative flex min-h-screen flex-col bg-bg text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
          <a
            href="#main"
            className="sr-only font-sans text-caption font-semibold focus:not-sr-only focus:absolute focus:left-18 focus:top-18 focus:z-[60] focus:rounded-pill focus:border-panel focus:border-ink focus:bg-bg focus:px-18 focus:py-10 focus:text-ink focus:no-underline"
          >
            {t("nav.skip")}
          </a>

          {/* ── mobile top bar: sticky, so the only route out of the page is never carried off the top ── */}
          <header className="sticky top-0 z-30 flex h-[var(--app-bar-h)] flex-none items-center justify-between gap-12 border-b-panel border-ink bg-bg px-18 lg:hidden">
            <p className="m-0 font-disp text-h3 leading-none tracking-disp">{t("app.name")}</p>
            <div className="flex items-center gap-10">
              {user.role === "doctor" ? <NotificationsBell /> : null}
              <OpenPaletteButton />
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-expanded={sheetOpen}
                aria-label={t("nav.open")}
                aria-controls="app-nav-sheet"
                className="grid h-44 w-44 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
              >
                <Icon name="menu" size={20} />
              </button>
            </div>
          </header>

          {/* ── desktop rail ── */}
          <aside className="rail-surface hidden w-rail flex-none flex-col overflow-y-auto px-14 pb-18 pt-[clamp(14px,3vh,26px)] lg:flex">
            <Rail {...railProps} showBell={user.role === "doctor"} />
          </aside>

          {/* ── mobile sheet ── */}
          <div
            aria-hidden={!sheetOpen}
            className={cn(
              "fixed inset-0 bg-[var(--scrim)] transition-opacity duration-drawer ease-drawer lg:hidden",
              OVERLAY_Z.drawerScrim,
              sheetOpen ? "opacity-[var(--scrim-drawer)]" : "pointer-events-none opacity-0"
            )}
            onClick={closeSheet}
          />
          <div
            id="app-nav-sheet"
            ref={sheetRef}
            {...dialogProps({ label: t("nav.primary"), modal: sheetOpen })}
            tabIndex={-1}
            className={cn(
              "rail-surface fixed inset-y-0 left-0 flex w-[288px] flex-col overflow-y-auto",
              OVERLAY_Z.drawer,
              "px-14 pb-18 pt-18",
              "transition-[transform,visibility] duration-drawer ease-drawer lg:hidden motion-reduce:transition-none",
              sheetOpen ? "visible translate-x-0" : "invisible -translate-x-full"
            )}
          >
            <div className="mb-18 flex items-center justify-end">
              <button
                type="button"
                onClick={closeSheet}
                aria-label={t("nav.close")}
                className="grid h-44 w-44 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <Rail {...railProps} onNavigate={closeSheet} />
          </div>

          {/* ── the only thing that scrolls, from `lg` up ── */}
          <main id="main" className="flex min-w-0 flex-1 flex-col px-18 pb-44 pt-22 lg:overflow-y-auto lg:px-44 lg:pt-32">
            <div className="flex-1">{children}</div>
            <p className="m-0 mt-44 font-num text-micro uppercase tracking-micro text-dim">
              {t("app.disclaimer_short")} {t("app.disclaimer_tail")}
              <span className="sr-only"> v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
            </p>
          </main>
        </div>
      </ShortcutProvider>
    </NotificationFeedProvider>
  );
}
