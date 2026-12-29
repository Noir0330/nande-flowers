"use client";

import { type FieldValues, type Path, useFormContext } from "react-hook-form";
import { validationMessage } from "@/lib/i18n/admin-errors/translate";
import { useLocale } from "@/lib/i18n/I18nProvider";

export function useFieldError<T extends FieldValues>(name: Path<T>) {
  const { locale } = useLocale();
  const { getFieldState, formState } = useFormContext<T>();
  const { error } = getFieldState(name, formState);
  const message = error
    ? validationMessage({ code: error.type, message: error.message, path: name.split(".") }, locale)
    : undefined;

  return {
    message,
    errorId: `${name}-error`,
    invalid: message ? (true as const) : undefined,
    describedBy: message ? `${name}-error` : undefined,
  };
}
