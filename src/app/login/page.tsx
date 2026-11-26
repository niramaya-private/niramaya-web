"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/i18n";
import { ArrowIcon } from "@/components/art/icons";
import { Mark } from "@/components/art/mark";
import { serif } from "@/components/landing/fonts";
import { LangSwitch } from "@/components/landing/lang-switch";
import { BrandPanel } from "@/components/login/brand-panel";
import { LoginNotice, type LoginError } from "@/components/login/login-notice";
import { OtpInput } from "@/components/login/otp-input";
import "@/components/landing/site.css";
import "@/components/landing/landing.css";
import "@/components/login/login.css";

type Stage = "identifier" | "code";

/** A second code cannot be asked for sooner than this, and the screen counts it down. */
const RESEND_SECONDS = 30;

/** Codes where asking again will not help, so the notice takes focus and says to read it. */
const TERMINAL = new Set(["OTP_LOCKED", "OTP_HOURLY_LIMIT", "ACCOUNT_DISABLED", "NOT_STAFF"]);

/** The error codes that have a written fix. Anything else gets the generic one. */
const FIXABLE = new Set(["INVALID_IDENTIFIER", "OTP_INVALID", "OTP_EXPIRED", "OTP_LOCKED", "OTP_TOO_SOON", "OTP_HOURLY_LIMIT", "OTP_NOT_REQUESTED", "OTP_DELIVERY_NOT_CONFIGURED", "ACCOUNT_DISABLED", "RATE_LIMITED", "NETWORK_ERROR", "SERVER_UNREACHABLE"]);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function LoginForm() {
  const { t, err } = useT();
  const { signIn, signOut, user, ready } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const notStaff = params.get("notstaff");

  const [stage, setStage] = useState<Stage>("identifier");
  // A visitor who typed an email on the landing page arrives with it filled in. Nothing is sent until they press Send code.
  const [identifier, setIdentifier] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [dev, setDev] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [wait, setWait] = useState(0);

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

  return (
    <div className={`nl nl-login ${serif.variable}`}>
      <BrandPanel />
      <main className="nl-login-main">
        <div className="nl-login-bar">
          <Link href="/" className="nl-back">
            <ArrowIcon size={18} className="nl-back-ic" /> {t("site.login.back")}
          </Link>
          <LangSwitch />
        </div>

        <section className="nl-login-col" aria-label={t("site.login.card")}>
          <div className="nl-login-brand">
            <Mark size={28} />
            <span className="nl-serif">{t("site.brand")}</span>
          </div>
          <h1>{stage === "identifier" ? t("site.login.title") : t("site.login.code_title")}</h1>
          <p className="nl-login-sub">
            {stage === "identifier" ? t("site.login.sub") : <>{t("login.sent_to")} <b>{identifier.trim()}</b></>}
          </p>

          <div className="nl-login-body">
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
              >
                <label className="nl-label" htmlFor="login-identifier">{t("site.login.email")}</label>
                <input
                  id="login-identifier"
                  className="nl-input"
                  name="identifier"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={t("site.login.email_ph")}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  aria-invalid={error?.code === "INVALID_IDENTIFIER" || undefined}
                  aria-describedby="login-hint"
                  disabled={busy}
                  autoFocus
                />
                <p id="login-hint" className="nl-hint">{t("site.login.email_hint")}</p>
                <button type="submit" className="nl-btn nl-btn-dark nl-btn-block" disabled={busy}>
                  {busy ? t("login.sending") : t("login.send")}
                </button>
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
              >
                <label className="nl-label" htmlFor="login-code">{t("login.code")}</label>
                <OtpInput value={code} onChange={setCode} onComplete={(v) => void verify(v)} disabled={busy} invalid={error?.code === "OTP_INVALID" || error?.code === "SHORT_CODE"} describedBy="code-help" />
                {dev && <p className="nl-hint">{t("login.dev_hint")}</p>}
                <button type="submit" className="nl-btn nl-btn-dark nl-btn-block" disabled={busy}>
                  {busy ? t("login.verifying") : t("login.verify")}
                </button>

                {/* Before the cooldown ends the resend is a plain clock, not a control: nothing to double submit. */}
                <div id="code-help" className="nl-resend">
                  {wait > 0 ? (
                    <p className="nl-clock">{t("login.resend_in", { s: clock(wait) })}</p>
                  ) : (
                    <button type="button" className="nl-link" disabled={busy} onClick={() => void requestCode(true)}>
                      {busy ? t("login.sending") : t("login.resend")}
                    </button>
                  )}
                  <p className="nl-hint">{t("login.resend_note")}</p>
                  <button type="button" className="nl-link" onClick={back} disabled={busy}>
                    {t("login.change")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        <p className="nl-login-foot">{t("app.disclaimer")}</p>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
