"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { Button, DisclaimerBar, ErrorNote, Field, Mascot } from "@/components/ui";

function LoginForm() {
  const { t, err, lang, setLang } = useT();
  const { signIn, signOut } = useAuth();
  const router = useRouter();
  const notStaff = useSearchParams().get("notstaff");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [dev, setDev] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(id); }, [wait]);
  useEffect(() => { if (sent) codeRef.current?.focus(); }, [sent]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ dev_code?: string }>("/api/auth/otp/request", { body: { identifier }, auth: false });
      setSent(true); setWait(30);
      if (data.dev_code) { setCode(data.dev_code); setDev(true); } // demo mode: the server returns the code
    } catch (x) { setError(err(x)); setShake((n) => n + 1); } finally { setBusy(false); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const u = await signIn(identifier, code);
      if (u.role === "doctor") router.replace("/desk");
      else if (u.role === "admin") router.replace("/admin");
      else { await signOut(); setSent(false); setCode(""); setError(t("login.not_staff")); }
    } catch (x) { setError(err(x)); setCode(""); setShake((n) => n + 1); } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="grid flex-1 lg:grid-cols-[45fr_55fr]">
        <aside className="relative hidden flex-col justify-between bg-neem-900 p-10 text-white lg:flex">
          <span className="font-display text-2xl font-semibold">{t("app.name")}</span>
          <div className="anim-rise">
            <Mascot state="idle" size={120} />
            <h2 className="mt-6 max-w-sm font-display text-4xl font-semibold leading-tight">{t("login.hero")}</h2>
            <p className="mt-3 max-w-sm text-sm text-white/75">{t("login.hero_sub")}</p>
          </div>
          <p className="text-xs text-white/55">{t("app.disclaimer")}</p>
        </aside>
        <main className="relative flex flex-col justify-center px-6 py-10 sm:px-16">
          <div className="absolute right-6 top-6">
            <label className="sr-only" htmlFor="lang">Language</label>
            <select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm">
              {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div key={shake} className={`mx-auto w-full max-w-sm ${shake ? "anim-shake" : ""}`}>
            <h1 className="mb-1 text-3xl font-semibold">{t("login.title")}</h1>
            <p className="mb-6 text-sm text-muted">{t("login.subtitle")}</p>
            {(notStaff || error) && <div className="mb-4"><ErrorNote message={error ?? t("login.not_staff")} /></div>}
            {!sent ? (
              <form onSubmit={send} className="space-y-4">
                <Field label={t("login.identifier")} value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
                <Button type="submit" disabled={busy || identifier.trim().length < 3} className="w-full">{t("login.send")}</Button>
              </form>
            ) : (
              <form onSubmit={verify} className="space-y-4">
                <p className="text-sm text-muted">{identifier}</p>
                <div>
                  <label htmlFor="code" className="mb-1 block text-sm font-medium text-muted">{t("login.code")}</label>
                  <input id="code" ref={codeRef} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required
                    className="font-data h-12 w-full rounded-lg border border-line bg-surface px-3 text-center text-xl tracking-[0.5em] focus:border-neem-600" />
                </div>
                {dev && <p className="text-xs text-muted">{t("login.dev_hint")}</p>}
                <Button type="submit" disabled={busy || code.length !== 6} className="w-full">{t("login.verify")}</Button>
                <div className="flex justify-between text-sm">
                  <button type="button" className="underline" onClick={() => { setSent(false); setCode(""); setError(null); }}>{t("login.change")}</button>
                  <button type="button" className="underline disabled:no-underline disabled:opacity-50" disabled={wait > 0 || busy} onClick={() => send()}>{wait > 0 ? t("login.resend_in", { s: wait }) : t("login.resend")}</button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
      <DisclaimerBar />
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
