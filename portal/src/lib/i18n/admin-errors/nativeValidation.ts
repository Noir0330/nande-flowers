import type { Locale } from "../config";
import { errorText } from "./catalog";

type ValidatedField = {
  validity: ValidityState;
  type?: string;
  minLength?: number;
  maxLength?: number;
  min?: string;
  max?: string;
};

export function nativeValidationMessage(field: ValidatedField, locale: Locale): string {
  const validity = field.validity;
  if (validity.valueMissing) return errorText(locale, "fieldRequired");
  if (validity.typeMismatch)
    return errorText(
      locale,
      field.type === "email" ? "email" : field.type === "url" ? "url" : "invalid",
    );
  if (validity.tooShort) return errorText(locale, "minLength", { limit: field.minLength ?? 0 });
  if (validity.tooLong) return errorText(locale, "maxLength", { limit: field.maxLength ?? 0 });
  if (validity.rangeUnderflow) return errorText(locale, "minimum", { limit: field.min ?? "" });
  if (validity.rangeOverflow) return errorText(locale, "maximum", { limit: field.max ?? "" });
  if (validity.badInput || validity.stepMismatch) return errorText(locale, "number");
  if (validity.patternMismatch)
    return errorText(locale, field.type === "tel" ? "phone" : "invalid");
  return validity.valid ? "" : errorText(locale, "invalid");
}
