"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { Loading } from "@/components/ui";
import type { Role } from "@/lib/types";

/** Signed-in frame. Redirects to /login when there is no session and away when the role does not fit. */
export function Shell({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready, signOut } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!roles.includes(user.role)) router.replace(user.role === "admin" ? "/admin" : user.role === "doctor" ? "/desk" : "/login?notstaff=1");
  }, [ready, user, roles, router]);

  if (!ready || !user || !roles.includes(user.role)) return <main className="p-8"><Loading /></main>;

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <span className="text-lg font-semibold text-neem-700">{t("app.name")}</span>
          <nav className="flex gap-4 text-sm" aria-label="Main">
            {user.role === "doctor" && <Link href="/desk" className="hover:underline">{t("nav.desk")}</Link>}
            {user.role === "admin" && <Link href="/admin" className="hover:underline">{t("nav.admin")}</Link>}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <label className="sr-only" htmlFor="lang">Language</label>
            <select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-9 rounded-lg border border-line bg-white px-2">
              {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <span className="text-muted">{user.name ?? user.identifier}</span>
            <button className="underline" onClick={async () => { await signOut(); router.replace("/login"); }}>{t("nav.signout")}</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">{children}</main>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-xs text-muted">{t("app.disclaimer")} v{process.env.NEXT_PUBLIC_APP_VERSION}</footer>
    </div>
  );
}
