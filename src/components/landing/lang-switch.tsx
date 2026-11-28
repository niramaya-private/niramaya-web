"use client";

import { LANGUAGES, useT, type Lang } from "@/i18n";

/** The English and Hindi switch. One control for the landing and the login. */
export function LangSwitch({ dark = false }: { dark?: boolean }) {
  const { t, lang, setLang } = useT();
  return (
    <div className={`nl-lang ${dark ? "nl-lang-dark" : ""}`} role="group" aria-label={t("nav.language")}>
      {(Object.keys(LANGUAGES) as Lang[]).map((k) => (
        <button key={k} type="button" aria-pressed={lang === k} lang={k} onClick={() => setLang(k)}>
          {LANGUAGES[k]}
        </button>
      ))}
    </div>
  );
}
