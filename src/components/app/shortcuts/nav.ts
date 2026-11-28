import type { IconName } from "@/components/app/icons";
import type { Role } from "@/lib/types";

/**
 * Every screen behind the sign-in, in rail order, with its "go to" letter.
 *
 * One list for the rail, the command palette and the `g` shortcuts, so a route added to the app cannot be
 * reachable from one and missing from the others. Labels and search words are i18n keys, never text.
 */
export interface AppRoute {
  href: string;
  /** i18n key of the label. */
  labelKey: string;
  icon: IconName;
  /** The second key of its `g` sequence. */
  key: string;
  /** i18n key of a comma separated list of other words a person might type to find it. */
  keywordsKey: string;
  /** The rail group it sits under (an i18n key). */
  groupKey: string;
  roles: Role[];
}

export const APP_ROUTES: AppRoute[] = [
  { href: "/desk", labelKey: "nav.desk", icon: "overview", key: "d", keywordsKey: "nav.kw.desk", groupKey: "nav.group.clinic", roles: ["doctor"] },
  { href: "/patients", labelKey: "nav.patients_short", icon: "people", key: "p", keywordsKey: "nav.kw.patients", groupKey: "nav.group.clinic", roles: ["doctor"] },
  { href: "/consults", labelKey: "nav.consults", icon: "consult", key: "c", keywordsKey: "nav.kw.consults", groupKey: "nav.group.clinic", roles: ["doctor"] },
  { href: "/inbox", labelKey: "nav.inbox", icon: "bell", key: "i", keywordsKey: "nav.kw.inbox", groupKey: "nav.group.clinic", roles: ["doctor"] },
  { href: "/referrals", labelKey: "nav.referrals", icon: "arrowUp", key: "r", keywordsKey: "nav.kw.referrals", groupKey: "nav.group.clinic", roles: ["doctor"] },
  { href: "/knowledge", labelKey: "nav.knowledge", icon: "flag", key: "k", keywordsKey: "nav.kw.knowledge", groupKey: "nav.group.assist", roles: ["doctor"] },
  { href: "/assistant", labelKey: "nav.assistant", icon: "insights", key: "a", keywordsKey: "nav.kw.assistant", groupKey: "nav.group.assist", roles: ["doctor"] },
  { href: "/admin", labelKey: "nav.admin", icon: "shield", key: "m", keywordsKey: "nav.kw.admin", groupKey: "nav.group.admin", roles: ["admin"] },
];

export function routesFor(role: Role): AppRoute[] {
  return APP_ROUTES.filter((r) => r.roles.includes(role));
}

/** How a recently visited page is named in the palette (an i18n key), or null for a page not worth listing. */
export function recentPage(path: string): { labelKey: string; icon: IconName } | null {
  if (/^\/patients\/[^/]+$/.test(path)) return { labelKey: "palette.recent_chart", icon: "people" };
  if (/^\/consults\/[^/]+$/.test(path)) return { labelKey: "palette.recent_consult", icon: "consult" };
  const route = APP_ROUTES.find((r) => r.href === path);
  return route ? { labelKey: route.labelKey, icon: route.icon } : null;
}

const RECENT_KEY = "niramaya:recent-pages";
const RECENT_MAX = 6;

/**
 * Recently visited pages, newest first, in this browser only.
 *
 * Every storage access is wrapped: `localStorage` throws in some private windows and when site data is blocked,
 * and a convenience list is never worth a crashed shell. Only the path is kept, never a query string.
 */
export function readRecentPages(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string" && recentPage(p) !== null) : [];
  } catch {
    return [];
  }
}

export function recordRecentPage(path: string): void {
  if (!recentPage(path)) return;
  try {
    const next = [path, ...readRecentPages().filter((p) => p !== path)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the palette simply has no recent pages.
  }
}
