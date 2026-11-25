"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { DisclaimerBar, Loading, Mascot } from "@/components/ui";
import { CommandPalette } from "@/components/CommandPalette";
import { Notifications } from "@/components/Notifications";
import type { Role } from "@/lib/types";

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const ICONS = { desk: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", doc: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5", spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z", out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", panel: "M3 5h18v14H3zM9 5v14" };

/** Signed-in frame: left rail, top bar, disclaimer. Redirects to /login with no session and away when the role does not fit. */
export function Shell({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready, signOut } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();
  const path = usePathname();
  const [slim, setSlim] = useState(false);
  const [palette, setPalette] = useState(false);
  useEffect(() => { setSlim(localStorage.getItem("niramaya.rail") === "slim"); }, []);
  const toggle = () => setSlim((v) => { localStorage.setItem("niramaya.rail", v ? "wide" : "slim"); return !v; });

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!roles.includes(user.role)) router.replace(user.role === "admin" ? "/admin" : user.role === "doctor" ? "/desk" : "/login?notstaff=1");
  }, [ready, user, roles, router]);

  if (!ready || !user || !roles.includes(user.role)) return <main className="p-8"><Loading /></main>;

  const items = [
    ...(user.role === "doctor" ? [
      { href: "/desk", label: t("nav.desk"), icon: ICONS.desk, key: "d" },
      { href: "/patients", label: t("nav.patients_short"), icon: ICONS.people, key: "p" },
      { href: "/consults", label: t("nav.consults"), icon: ICONS.doc, key: "c" },
      { href: "/assistant", label: t("nav.assistant"), icon: ICONS.spark, key: "a" }] : []),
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
                  <Icon d={i.icon} />{!slim && i.label}{!slim && "key" in i && <kbd className="font-data ml-auto text-[10px] text-muted/70">g {i.key}</kbd>}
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
        <main className="min-w-0 flex-1 px-6 py-6 sm:px-8"><div className="mx-auto max-w-[1200px]">
          {user.role === "doctor" && (
            <div className="mb-5 flex items-center gap-3">
              <button onClick={() => setPalette(true)} className="press flex h-10 w-full max-w-md items-center justify-between rounded-lg border border-line bg-surface px-3 text-sm text-muted hover:border-neem-600">
                <span>{t("nav.search")}</span><kbd className="font-data rounded border border-line px-1.5 text-[10px]">Ctrl K</kbd>
              </button>
              <Notifications />
            </div>)}
          {children}
        </div></main>
      </div>
      <CommandPalette pages={items.map((i) => ({ href: i.href, label: i.label, key: "key" in i ? i.key : undefined }))} open={palette} setOpen={setPalette} />
      <DisclaimerBar />
      <p className="sr-only">v{process.env.NEXT_PUBLIC_APP_VERSION}</p>
    </div>
  );
}
