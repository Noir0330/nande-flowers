"use client";

import { useEffect } from "react";
import { nativeValidationMessage } from "@/lib/i18n/admin-errors/nativeValidation";
import { useLocale } from "@/lib/i18n/I18nProvider";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isField(target: EventTarget | null): target is Field {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Mounted only in admin/auth roots. Document capture also covers dialog portals. */
export function AdminFormValidation() {
  const { locale } = useLocale();
  useEffect(() => {
    const localized = new Map<Field, string>();
    const clear = (field: Field) => {
      if (localized.has(field) && field.validationMessage === localized.get(field)) {
        field.setCustomValidity("");
      }
      localized.delete(field);
    };
    const localize = (field: Field) => {
      clear(field);
      // Preserve custom validation owned by an individual field.
      if (field.validity.customError || field.validity.valid) return;
      const message = nativeValidationMessage(field, locale);
      field.setCustomValidity(message);
      localized.set(field, message);
    };
    const onInvalid = (event: Event) => {
      if (isField(event.target)) localize(event.target);
    };
    const onInput = (event: Event) => {
      if (isField(event.target)) clear(event.target);
    };
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      for (const field of localized.keys()) clear(field);
    };
  }, [locale]);
  return null;
}
