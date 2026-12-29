"use client";

import { useCallback, useMemo } from "react";
import { useLocale } from "../I18nProvider";
import { type ErrorKey, errorCatalog, errorText } from "./catalog";
import { getErrorMessage } from "./translate";

export function useAdminErrors() {
  const { locale } = useLocale();
  const errors = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(errorCatalog) as ErrorKey[]).map((key) => [key, errorText(locale, key)]),
      ) as Record<ErrorKey, string>,
    [locale],
  );
  const errorMessage = useCallback(
    (error: unknown, fallback?: string) => getErrorMessage(error, locale, fallback),
    [locale],
  );
  return { errors, errorMessage };
}
