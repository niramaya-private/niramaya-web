"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "./en.json";
import hi from "./hi.json";
import siteEn from "./site-en.json";
import siteHi from "./site-hi.json";
import careEn from "./care-en.json";
import careHi from "./care-hi.json";
import { ApiError } from "@/lib/api";

export const LANGUAGES = { en: "English", hi: "हिन्दी" } as const;
export type Lang = keyof typeof LANGUAGES;
const catalogues: Record<Lang, Record<string, unknown>> = { en: { ...en, ...siteEn, ...careEn }, hi: { ...hi, ...siteHi, ...careHi } };

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string; err: (e: unknown) => string };
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = localStorage.getItem("niramaya.lang") as Lang | null;
    if (saved && saved in LANGUAGES) setLangState(saved);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { setLangState(l); localStorage.setItem("niramaya.lang", l); }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    const raw = (catalogues[lang][key] ?? catalogues.en[key] ?? key) as string; // fall back to English, then the key
    return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : raw;
  }, [lang]);

  const err = useCallback((e: unknown) => {
    if (e instanceof ApiError) {
      const k = `error.${e.code}`;
      return catalogues[lang][k] || catalogues.en[k] ? t(k) : e.message || t("error.generic");
    }
    return t("error.generic");
  }, [lang, t]);

  const value = useMemo(() => ({ lang, setLang, t, err }), [lang, setLang, t, err]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useT() {
  const c = useContext(I18n);
  if (!c) throw new Error("useT needs I18nProvider");
  return c;
}
