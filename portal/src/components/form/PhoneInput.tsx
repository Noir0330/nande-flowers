"use client";

import { type ComponentProps, useId, useState } from "react";
import { Input } from "@/components/ui/input";

type PhoneInputProps = Omit<
  ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "maxLength" | "pattern"
> & {
  value: string;
  onValueChange: (digits: string) => void;
  allowInternational?: boolean;
  locale?: "mn" | "en" | "zh";
  errorClassName?: string;
};

const format = (digits: string) =>
  digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
const digitCount = (text: string) => text.replace(/\D/g, "").length;
export function formatPhoneNumber(value: string): string {
  const compact = value.replace(/[\s().-]/g, "");
  if (/^\d{0,8}$/.test(compact)) return format(compact);
  if (/^\+976\d{0,8}$/.test(compact)) return `+976 ${format(compact.slice(4))}`.trimEnd();
  if (/^\+?\d+$/.test(compact)) return compact;
  return value;
}

const messages = {
  mn: {
    national: "Утасны дугаар 8 оронтой байна.",
    international: "8 оронтой дугаар эсвэл + улсын кодтой дугаар оруулна уу.",
  },
  en: {
    national: "Enter an 8-digit phone number.",
    international: "Enter an 8-digit number or an international number starting with +.",
  },
  zh: {
    national: "请输入8位电话号码。",
    international: "请输入8位电话号码，或以 + 国家代码开头的国际号码。",
  },
};

export function PhoneInput({
  value,
  onValueChange,
  allowInternational = false,
  locale = "mn",
  errorClassName = "text-xs text-destructive",
  onBlur,
  onInvalid,
  onKeyDown,
  onPaste,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: PhoneInputProps) {
  const errorId = useId();
  const [touched, setTouched] = useState(false);
  const compact = value.replace(/[\s().-]/g, "");
  const international = allowInternational && compact.startsWith("+");
  // Existing longer numbers remain editable and are never shortened by the mask.
  const extended = allowInternational && !international && /^\d{9,}$/.test(compact);
  const display = formatPhoneNumber(value);
  const pattern = international
    ? compact.startsWith("+976")
      ? "\\+976 [0-9]{4}-[0-9]{4}"
      : "\\+[0-9]{4,15}"
    : extended
      ? "[0-9]{9,}"
      : "[0-9]{4}-[0-9]{4}";
  const invalid =
    (Boolean(props.required) && !display) ||
    (Boolean(display) && !new RegExp(`^(?:${pattern})$`).test(display));
  const showError = touched && invalid;
  const capacity = international
    ? compact.startsWith("+976")
      ? 11
      : 15
    : extended
      ? Math.max(32, digitCount(compact))
      : 8;

  const update = (input: HTMLInputElement, next: string, caretDigits: number) => {
    const formatted = formatPhoneNumber(next);
    input.value = formatted;
    let caret = formatted.startsWith("+") ? 1 : 0;
    let seen = 0;
    while (caret < formatted.length && seen < caretDigits) {
      if (/\d/.test(formatted[caret])) seen++;
      caret++;
    }
    input.setSelectionRange(caret, caret);
    onValueChange(next);
  };

  return (
    <>
      <Input
        {...props}
        type="tel"
        inputMode={allowInternational ? "tel" : "numeric"}
        autoComplete={props.autoComplete ?? (allowInternational ? "tel" : "tel-national")}
        placeholder={props.placeholder ?? "8888-8232"}
        pattern={pattern}
        value={display}
        aria-invalid={showError || ariaInvalid}
        aria-describedby={
          [describedBy, showError ? errorId : null].filter(Boolean).join(" ") || undefined
        }
        onChange={(event) => {
          const input = event.currentTarget;
          const caretDigits = digitCount(
            input.value.slice(0, input.selectionStart ?? input.value.length),
          );
          const plus = allowInternational && input.value.trimStart().startsWith("+");
          const limit = plus ? (input.value.startsWith("+976") ? 11 : 15) : capacity;
          const next = `${plus ? "+" : ""}${input.value.replace(/\D/g, "").slice(0, limit)}`;
          update(input, next, caretDigits);
        }}
        onPaste={(event) => {
          onPaste?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          const input = event.currentTarget;
          const start = digitCount(input.value.slice(0, input.selectionStart ?? 0));
          const end = digitCount(input.value.slice(0, input.selectionEnd ?? 0));
          const current = input.value.replace(/\D/g, "");
          const text = event.clipboardData.getData("text").trim();
          let pasted = text.replace(/\D/g, "");
          if (!allowInternational && text.startsWith("+976") && pasted.length === 11)
            pasted = pasted.slice(3);
          if (!pasted) return;
          const replacesAll = start === 0 && end === current.length;
          if (allowInternational && replacesAll && (text.startsWith("+") || pasted.length > 8)) {
            // Preserve complete pasted international / existing long numbers, never truncate them.
            if (
              text.startsWith("+") &&
              (pasted.length > 15 || (text.startsWith("+976") && pasted.length !== 11))
            )
              return;
            if (pasted.length > 32) return;
            update(input, `${text.startsWith("+") ? "+" : ""}${pasted}`, pasted.length);
            return;
          }
          const inserted = pasted.slice(
            0,
            Math.max(0, capacity - (current.length - (end - start))),
          );
          if (!inserted) return;
          update(
            input,
            `${international ? "+" : ""}${current.slice(0, start)}${inserted}${current.slice(end)}`,
            start + inserted.length,
          );
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          const input = event.currentTarget;
          const start = input.selectionStart ?? 0;
          if (start !== input.selectionEnd) return;
          const backward = event.key === "Backspace" && input.value[start - 1] === "-";
          const forward = event.key === "Delete" && input.value[start] === "-";
          if (!backward && !forward) return;
          event.preventDefault();
          const current = input.value.replace(/\D/g, "");
          const index = digitCount(input.value.slice(0, start)) - (backward ? 1 : 0);
          update(
            input,
            `${international ? "+" : ""}${current.slice(0, index)}${current.slice(index + 1)}`,
            index,
          );
        }}
        onBlur={(event) => {
          setTouched(true);
          onBlur?.(event);
        }}
        onInvalid={(event) => {
          setTouched(true);
          onInvalid?.(event);
          if (!event.defaultPrevented) {
            event.preventDefault();
            event.currentTarget.focus();
          }
        }}
      />
      {showError ? (
        <p id={errorId} className={errorClassName}>
          {messages[locale][allowInternational ? "international" : "national"]}
        </p>
      ) : null}
    </>
  );
}
