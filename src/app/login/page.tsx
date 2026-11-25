"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/i18n";
import { Button, Card, ErrorNote, Field } from "@/components/ui";

function LoginForm() {
  const { t, err } = useT();
  const { signIn, signOut } = useAuth();
  const router = useRouter();
  const notStaff = useSearchParams().get("notstaff");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [dev, setDev] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await api<{ dev_code?: string }>("/api/auth/otp/request", { body: { identifier }, auth: false });
      setSent(true);
      if (data.dev_code) { setCode(data.dev_code); setDev(true); } // demo mode: the server returns the code
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const u = await signIn(identifier, code);
      if (u.role === "doctor") router.replace("/desk");
      else if (u.role === "admin") router.replace("/admin");
      else { await signOut(); setSent(false); setCode(""); setError(t("login.not_staff")); }
    } catch (x) { setError(err(x)); } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="mb-1 text-2xl font-semibold">{t("login.title")}</h1>
      <p className="mb-6 text-sm text-muted">{t("login.subtitle")}</p>
      <Card>
        {(notStaff || error) && <div className="mb-4"><ErrorNote message={error ?? t("login.not_staff")} /></div>}
        {!sent ? (
          <form onSubmit={send} className="space-y-4">
            <Field label={t("login.identifier")} value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
            <Button type="submit" disabled={busy || identifier.trim().length < 3} className="w-full">{t("login.send")}</Button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            <p className="text-sm text-muted">{identifier}</p>
            <Field label={t("login.code")} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required />
            {dev && <p className="text-xs text-muted">{t("login.dev_hint")}</p>}
            <Button type="submit" disabled={busy || code.length !== 6} className="w-full">{t("login.verify")}</Button>
            <button type="button" className="text-sm underline" onClick={() => { setSent(false); setCode(""); setError(null); }}>{t("login.change")}</button>
          </form>
        )}
      </Card>
      <p className="mt-6 text-xs text-muted">{t("app.disclaimer")}</p>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
