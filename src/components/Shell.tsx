"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { DisclaimerBar, Loading, Mascot } from "@/components/ui";
import type { Role } from "@/lib/types";

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const ICONS = { desk: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", panel: "M3 5h18v14H3zM9 5v14" };

/** Signed-in frame: left rail, top bar, disclaimer. Redirects to /login with no session and away when the role does not fit. */
export function Shell({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready, signOut } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();
  const path = usePathname();
  const [slim, setSlim] = useState(false);
  useEffect(() => { setSlim(localStorage.getItem("niramaya.rail") === "slim"); }, []);
  const toggle = () => setSlim((v) => { localStorage.setItem("niramaya.rail", v ? "wide" : "slim"); return !v; });

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!roles.includes(user.role)) router.replace(user.role === "admin" ? "/admin" : user.role === "doctor" ? "/desk" : "/login?notstaff=1");
  }, [ready, user, roles, router]);

  if (!ready || !user || !roles.includes(user.role)) return <main className="p-8"><Loading /></main>;

  const items = [
    ...(user.role === "doctor" ? [{ href: "/desk", label: t("nav.desk"), icon: ICONS.desk }] : []),
    ...(user.role === "admin" ? [{ href: "/admin", label: t("nav.admin"), icon: ICONS.shield }] : []),
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1">
        <aside className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface py-4 transition-[width] duration-200 sm:flex ${slim ? "w-16 px-2" : "w-56 px-3"}`} aria-label="Main">
          <div className="mb-6 flex items-center gap-2 px-2"><Mascot size={28} />{!slim && <span className="font-display text-xl font-semibold text-neem-700">{t("app.name")}</span>}</div>
          <nav className="flex flex-col gap-1">
            {items.map((i) => {
              const on = path === i.href || path.startsWith(i.href + "/");
              return (
                <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} title={i.label}
                  className={`press flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium ${on ? "bg-neem-50 text-neem-700" : "text-muted hover:bg-wash hover:text-ink"}`}>
                  <Icon d={i.icon} />{!slim && i.label}
                </Link>);
            })}
          </nav>
          <div className="mt-auto space-y-2 border-t border-line pt-3">
            {!slim && (
              <div className="px-2">
                <p className="truncate text-sm font-medium">{user.name ?? user.identifier}</p>
                <p className="text-xs capitalize text-muted">{user.role}</p>
              </div>)}
            <label className="sr-only" htmlFor="lang">Language</label>
            <select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm">
              {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{slim ? k : v}</option>)}
            </select>
            <button className="press flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-wash" title={t("nav.signout")} onClick={async () => { await signOut(); router.replace("/login"); }}>
              <Icon d={ICONS.out} />{!slim && t("nav.signout")}
            </button>
            <button className="press flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-wash" onClick={toggle} title={t("nav.collapse")}>
              <Icon d={ICONS.panel} />{!slim && t("nav.collapse")}
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-6 py-6 sm:px-8"><div className="mx-auto max-w-[1200px]">{children}</div></main>
      </div>
      <DisclaimerBar />
      <p className="sr-only">v{process.env.NEXT_PUBLIC_APP_VERSION}</p>
    </div>
  );
}
