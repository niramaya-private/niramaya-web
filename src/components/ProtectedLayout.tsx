"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { api } from "@/lib/api";
import { BADGES_EVENT, inboxBadge, type Badges } from "@/lib/care";
import { useAuth } from "@/lib/auth";
import { useT } from "@/i18n";
import { applyTheme, readThemePreference } from "@/lib/theme";
import { useScrollRestore } from "@/lib/scroll-restore";
import { NotificationFeedProvider } from "@/components/app/notification-feed";
import { Skeleton } from "@/components/app/primitives";
import { APP_ROUTES, routesFor, ShortcutProvider } from "@/components/app/shortcuts";
import { Rail } from "@/components/app/shell/Rail";
import { AgentDock } from "@/components/agent/AgentDock";
import { AgentScopeProvider } from "@/components/agent/scope";

/**
 * The application shell: an ink rail beside a cream page, exactly one window tall. The rail never moves; `<main>` is the
 * only scroller and every page puts its content in a PageShell (gutters, width, the clear band for the agent button).
 * The floating agent lives here so it is on every page and knows where it is. The shell is `relative` on purpose:
 * screen-reader-only labels are absolutely positioned and must not escape its overflow-hidden.
 */
export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { user, ready, signOut } = useAuth();
  const { t } = useT();
  const [activeConsults, setActiveConsults] = useState(0);
  const [badges, setBadges] = useState<Badges | null>(null);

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

  // The counts beside Inbox: refreshed on every page change and whenever the inbox changes something.
  useEffect(() => {
    if (user?.role !== "doctor") return;
    const load = () => api<Badges>("/api/me/badges").then((r) => setBadges(r.data)).catch(() => setBadges(null));
    load();
    window.addEventListener(BADGES_EVENT, load);
    return () => window.removeEventListener(BADGES_EVENT, load);
  }, [user?.role, pathname]);

  if (!ready || !user || !allowed) {
    return (
      <div className="flex min-h-screen bg-bg">
        <aside className="rail-surface hidden w-rail flex-none flex-col gap-16 p-16 lg:flex">
          <Skeleton className="h-24 w-96 rounded-md" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-chip w-full rounded-pill opacity-20" />
          ))}
        </aside>
        <main className="flex-1 p-32">
          <Skeleton className="h-40 w-[220px] rounded-md" />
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
    badges: { "/inbox": inboxBadge(badges) },
    onSignOut: () => void signOut().then(() => router.replace("/login")),
  };

  return (
    <NotificationFeedProvider onBadges={setBadges}>
      <AgentScopeProvider>
        <ShortcutProvider>
          <div className="relative flex h-screen overflow-hidden bg-bg text-ink">
            <a
              href="#main"
              className="sr-only font-sans text-caption font-semibold focus:not-sr-only focus:absolute focus:left-16 focus:top-16 focus:z-[60] focus:rounded-pill focus:border-panel focus:border-ink focus:bg-bg focus:px-16 focus:py-12 focus:text-ink focus:no-underline"
            >
              {t("nav.skip")}
            </a>

            {/* the rail: fixed beside the page, never scrolls with it */}
            <aside className="rail-surface flex w-rail flex-none flex-col overflow-y-auto px-16 pb-16 pt-24">
              <Rail {...railProps} showBell={user.role === "doctor"} />
            </aside>

            {/* the only thing that scrolls. Pages bring their own PageShell. */}
            <main id="main" className="min-w-0 flex-1 overflow-y-auto">
              {children}
              <span className="sr-only">v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
            </main>

            {user.role === "doctor" ? <AgentDock /> : null}
          </div>
        </ShortcutProvider>
      </AgentScopeProvider>
    </NotificationFeedProvider>
  );
}
