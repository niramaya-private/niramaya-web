"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useT, type Lang } from "@/i18n";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Select } from "@/components/app/form";
import { BucketCards } from "@/components/login/bucket-cards";
import { LoginNotice, type LoginError } from "@/components/login/login-notice";
import { LinkButton } from "@/components/app/link-button";
import { OtpInput } from "@/components/login/otp-input";

type Stage = "identifier" | "code";

/** A second code cannot be asked for sooner than this, and the screen counts it down. */
const RESEND_SECONDS = 30;

/** Codes where asking again will not help, so the notice takes focus and says to read it. */
const TERMINAL = new Set(["OTP_LOCKED", "OTP_HOURLY_LIMIT", "ACCOUNT_DISABLED", "NOT_STAFF"]);

/** The error codes that have a written fix. Anything else gets the generic one. */
const FIXABLE = new Set(["INVALID_IDENTIFIER", "OTP_INVALID", "OTP_EXPIRED", "OTP_LOCKED", "OTP_TOO_SOON", "OTP_HOURLY_LIMIT", "OTP_NOT_REQUESTED", "OTP_DELIVERY_NOT_CONFIGURED", "ACCOUNT_DISABLED", "RATE_LIMITED", "NETWORK_ERROR", "SERVER_UNREACHABLE"]);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function LoginForm() {
  const { t, err, lang, setLang } = useT();
  const { signIn, signOut, user, ready } = useAuth();
  const router = useRouter();
  const notStaff = useSearchParams().get("notstaff");

  const [stage, setStage] = useState<Stage>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [dev, setDev] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [wait, setWait] = useState(0);
  const [done, setDone] = useState(false);

  // The double-submit guard lives in a ref as well as in state: two clicks inside one React batch both read the old
  // `busy === false`, and a duplicate request would invalidate the code already on its way.
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // Already signed in? Leave. A person who is not staff stays, with the note on why.
  useEffect(() => {
    if (ready && user?.role === "doctor") router.replace("/desk");
    else if (ready && user?.role === "admin") router.replace("/admin");
  }, [ready, user, router]);

  // Every notice names the fix: the title says what happened, the second line says what to do.
  const toError = useCallback(
    (x: unknown): LoginError => {
      const code = x instanceof ApiError ? x.code : "GENERIC";
      return { code, title: err(x), fix: t(`login.fix.${FIXABLE.has(code) ? code : "GENERIC"}`), terminal: TERMINAL.has(code) };
    },
    [err, t],
  );

  // A person who is not staff reaches this screen with a note on why.
  const noticeRef = useRef<HTMLDivElement>(null);
  const shown: LoginError | null = error ?? (notStaff ? { code: "NOT_STAFF", title: t("login.not_staff"), fix: t("login.fix.NOT_STAFF"), terminal: true } : null);
  const terminal = shown?.terminal;
  const shownTitle = shown?.title;
  useEffect(() => {
    if (terminal) noticeRef.current?.focus();
  }, [terminal, shownTitle]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, []);

  const requestCode = useCallback(
    (resend = false) =>
      run(async () => {
        try {
          const { data } = await api<{ dev_code?: string }>("/api/auth/otp/request", { body: { identifier: identifier.trim() }, auth: false });
          setWait(RESEND_SECONDS);
          setCode("");
          // Demo mode: the server returns the code, and the form fills it in.
          if (data.dev_code) {
            setCode(data.dev_code);
            setDev(true);
          } else {
            setDev(false);
          }
          if (!resend) setStage("code");
        } catch (x) {
          setError(toError(x));
        }
      }),
    [identifier, run, toError],
  );

  const verify = useCallback(
    (value: string) =>
      run(async () => {
        try {
          const u = await signIn(identifier.trim(), value);
          if (u.role === "doctor" || u.role === "admin") setDone(true);
          if (u.role === "doctor") router.replace("/desk");
          else if (u.role === "admin") router.replace("/admin");
          else {
            await signOut();
            setStage("identifier");
            setCode("");
            setError({ code: "NOT_STAFF", title: t("login.not_staff"), fix: t("login.fix.NOT_STAFF"), terminal: true });
          }
        } catch (x) {
          setCode("");
          setDev(false);
          setError(toError(x));
        }
      }),
    [identifier, router, run, signIn, signOut, t, toError],
  );

  function back() {
    setStage("identifier");
    setCode("");
    setError(null);
    setDev(false);
  }

  // How far along the sign-in is, for the cards: a plausible identifier, a code sent, then each half of the digits.
  const progress = stage === "identifier" ? (identifier.trim().length >= 3 ? 1 : 0) : code.length >= 6 ? 4 : code.length >= 3 ? 3 : 2;

  return (
    <main className="min-h-screen bg-bg text-ink">
      <div className="mx-auto grid min-h-screen max-w-[1180px] content-center items-center gap-32 px-22 py-32 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-64 lg:px-44 lg:py-44">
        {/* ── form ─────────────────────────────────────────────────────── */}
        <section className="order-1 w-full lg:order-none">
          <div className="mb-32 flex items-center justify-end gap-14">
            <div className="w-[132px]">
              <label className="sr-only" htmlFor="lang">{t("nav.language")}</label>
              <Select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="py-8 pl-14 pr-32 text-caption">
                {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
          </div>

          <span className="font-num text-label uppercase text-dim">{stage === "identifier" ? t("login.title") : t("login.code_kicker")}</span>
          <h1 className="mt-12 font-disp text-h1 tracking-disp text-ink">{stage === "identifier" ? t("login.heading") : t("login.code_heading")}</h1>
          <p className="mt-12 max-w-[42ch] font-sans text-body text-dim-2">
            {stage === "identifier" ? t("login.subtitle") : <>{t("login.sent_to")} <span className="font-medium text-ink">{identifier.trim()}</span></>}
          </p>

          <div className="mt-32 flex flex-col gap-18">
            {shown && <LoginNotice ref={noticeRef} error={shown} />}

            {stage === "identifier" ? (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (identifier.trim().length < 3) {
                    setError({ code: "INVALID_IDENTIFIER", title: t("error.INVALID_IDENTIFIER"), fix: t("login.fix.INVALID_IDENTIFIER"), terminal: false });
                    return;
                  }
                  void requestCode();
                }}
                className="flex flex-col gap-14"
              >
                <div className="flex flex-col gap-8">
                  <Label htmlFor="login-identifier" variant="field">{t("login.identifier")}</Label>
                  <Input
                    id="login-identifier"
                    name="identifier"
                    autoComplete="username"
                    placeholder={t("login.identifier_ph")}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    invalid={error?.code === "INVALID_IDENTIFIER"}
                    disabled={busy}
                    autoFocus
                  />
                </div>
                <Button type="submit" size="block" busy={busy}>{busy ? t("login.sending") : t("login.send")}</Button>
              </form>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (code.length !== 6) {
                    setError({ code: "SHORT_CODE", title: t("login.short_code"), fix: t("login.fix.SHORT_CODE"), terminal: false });
                    return;
                  }
                  void verify(code);
                }}
                className="flex flex-col gap-14"
              >
                <div className="flex flex-col gap-8">
                  <Label htmlFor="login-code" variant="field">{t("login.code")}</Label>
                  <OtpInput value={code} onChange={setCode} onComplete={(v) => void verify(v)} disabled={busy} invalid={error?.code === "OTP_INVALID" || error?.code === "SHORT_CODE"} describedBy="code-help" />
                  {dev && <p className="m-0 font-sans text-caption text-dim-2">{t("login.dev_hint")}</p>}
                </div>

                <Button type="submit" size="block" busy={busy}>{busy ? t("login.verifying") : t("login.verify")}</Button>

                {/* Before the cooldown elapses the resend is NOT a button. It is a mono clock with no border, no fill and
                    no stamp: you cannot double-submit an affordance that was never drawn. Resending replaces the code
                    already on its way. */}
                <div id="code-help" className="flex flex-col gap-8">
                  {wait > 0 ? (
                    <p className="m-0 font-num text-meta uppercase text-dim">{t("login.resend_in", { s: clock(wait) })}</p>
                  ) : (
                    <Button type="button" size="block" variant="ghost" busy={busy} onClick={() => void requestCode(true)}>
                      {busy ? t("login.sending") : t("login.resend")}
                    </Button>
                  )}
                  <p className="m-0 font-sans text-caption text-dim-2">{t("login.resend_note")}</p>
                  <LinkButton onClick={back} disabled={busy} className="self-start disabled:cursor-default">
                    {t("login.change")}
                  </LinkButton>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* ── cards ────────────────────────────────────────────────────── */}
        <section className="order-0 flex flex-col items-center lg:order-none lg:items-end">
          <BucketCards progress={progress} done={done} className="h-auto w-full max-w-[240px] lg:max-w-[560px]" />
          <p className="mt-24 hidden max-w-[36ch] text-right font-sans text-body text-dim-2 lg:block">{t("login.hero_sub")}</p>
          <p className="mt-14 hidden text-right font-num text-micro uppercase tracking-micro text-dim lg:block">
            {t("app.disclaimer_short")} {t("land.close.foot")}
          </p>
        </section>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
