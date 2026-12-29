"use client";

import { NextIntlClientProvider } from "next-intl";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { defaultLocale, intlMessages, isLocale, type Locale, localeHtmlLang } from "./config";

type LocaleContextValue = {
  locale: Locale;
  selectLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);
const storageKey = "starter-locale";

export function I18nProvider({
  children,
  locale: initialLocale = defaultLocale,
}: {
  children: ReactNode;
  locale?: Locale;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const localeRef = useRef(locale);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(storageKey);
      if (isLocale(savedLocale)) setLocale(savedLocale);
    } catch {
      // The default locale remains available when browser storage is unavailable.
    }
  }, []);

  useEffect(() => {
    const previousLang = document.documentElement.lang;
    document.documentElement.lang = localeHtmlLang[locale];
    return () => {
      document.documentElement.lang = previousLang;
    };
  }, [locale]);

  const selectLocale = useCallback((nextLocale: Locale) => {
    if (nextLocale === localeRef.current) return;

    const commitLocale = () => {
      localeRef.current = nextLocale;
      setLocale(nextLocale);
      try {
        localStorage.setItem(storageKey, nextLocale);
      } catch {
        // Language switching still works for the current visit without persistence.
      }
    };

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof document.startViewTransition !== "function"
    ) {
      commitLocale();
      return;
    }

    const root = document.documentElement;
    root.dataset.localeTransition = "active";
    const transition = document.startViewTransition(() => {
      flushSync(() => {
        commitLocale();
      });
    });
    const finishTransition = () => {
      delete root.dataset.localeTransition;
    };
    transition.finished.then(finishTransition, finishTransition);
  }, []);

  const contextValue = useMemo(() => ({ locale, selectLocale }), [locale, selectLocale]);

  return (
    <LocaleContext.Provider value={contextValue}>
      <NextIntlClientProvider
        locale={locale}
        messages={intlMessages[locale]}
        timeZone="Asia/Ulaanbaatar"
      >
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used inside I18nProvider");
  }
  return context;
}
