"use client";

import { Fragment, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";

type RegistrationNumberInputProps = {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  locale?: "mn" | "en" | "zh";
};

const MONGOLIAN_CYRILLIC_LETTERS = [
  "А",
  "Б",
  "В",
  "Г",
  "Д",
  "Е",
  "Ё",
  "Ж",
  "З",
  "И",
  "Й",
  "К",
  "Л",
  "М",
  "Н",
  "О",
  "Ө",
  "П",
  "Р",
  "С",
  "Т",
  "У",
  "Ү",
  "Ф",
  "Х",
  "Ц",
  "Ч",
  "Ш",
  "Щ",
  "Ъ",
  "Ы",
  "Ь",
  "Э",
  "Ю",
  "Я",
] as const;

const registrationNumberPattern = /^(?:(?=\p{Script=Cyrillic})\p{L}){2}[0-9]{8}$/u;

const messages = {
  mn: {
    invalid: "Эхний 2 үсгийг сонгоод дараагийн 8 оронтой тоог оруулна уу.",
    firstLetter: "Регистрийн эхний үсэг",
    secondLetter: "Регистрийн хоёр дахь үсэг",
    pickerTitle: "Регистрийн үсэг сонгох",
    pickerDescription: "Эхний хоёр үсгээ сонгоно уу.",
    cancel: "Болих",
    clear: "Арилгах",
    done: "Боллоо",
  },
  en: {
    invalid: "Select 2 letters, then enter the following 8 digits.",
    firstLetter: "First registration letter",
    secondLetter: "Second registration letter",
    pickerTitle: "Choose registration letters",
    pickerDescription: "Choose the first two letters of the registration number.",
    cancel: "Cancel",
    clear: "Clear",
    done: "Done",
  },
  zh: {
    invalid: "请选择前2个字母，再输入后面的8位数字。",
    firstLetter: "注册号码第一个字母",
    secondLetter: "注册号码第二个字母",
    pickerTitle: "选择注册号码字母",
    pickerDescription: "请选择注册号码的前两个字母。",
    cancel: "取消",
    clear: "清除",
    done: "完成",
  },
};

export function isValidRegistrationNumber(value: string) {
  return registrationNumberPattern.test(value.toLocaleUpperCase("mn-MN"));
}

export function RegistrationNumberInput({
  id,
  value,
  onValueChange,
  locale = "mn",
}: RegistrationNumberInputProps) {
  const errorId = useId();
  const [touched, setTouched] = useState(false);
  const normalizedValue = value.toLocaleUpperCase("mn-MN");
  const firstLetter = normalizedValue[0] ?? "";
  const secondLetter = normalizedValue[1] ?? "";
  const digits = normalizedValue.slice(2).replace(/\D/g, "").slice(0, 8);
  const lettersComplete = Boolean(firstLetter && secondLetter);
  const invalid = Boolean(value) && !isValidRegistrationNumber(value);
  const showError = touched && invalid;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeLetterSlot, setActiveLetterSlot] = useState<0 | 1>(0);
  const [pendingLetters, setPendingLetters] = useState({ first: "", second: "" });
  const pendingLettersComplete = Boolean(pendingLetters.first && pendingLetters.second);

  const updateValue = (first: string, second: string, nextDigits: string) => {
    onValueChange(`${first}${second}${nextDigits}`);
  };

  const openPicker = (slot: 0 | 1) => {
    setPendingLetters({ first: firstLetter, second: secondLetter });
    setActiveLetterSlot(slot === 1 && !firstLetter ? 0 : slot);
    setPickerOpen(true);
  };

  const letterSlots = [
    { slot: 0, letter: firstLetter, label: messages[locale].firstLetter },
    { slot: 1, letter: secondLetter, label: messages[locale].secondLetter },
  ] as const;

  const chooseLetter = (letter: string) => {
    if (activeLetterSlot === 0) {
      setPendingLetters((current) => ({ ...current, first: letter }));
      setActiveLetterSlot(1);
      return;
    }

    setPendingLetters((current) => ({ ...current, second: letter }));
  };

  const saveLetters = () => {
    updateValue(pendingLetters.first, pendingLetters.second, digits);
    setPickerOpen(false);
  };

  const clearValue = () => {
    onValueChange("");
    setTouched(false);
    setPickerOpen(false);
  };

  return (
    <div>
      <div
        className="flex h-10 w-full min-w-0 items-center rounded-lg border border-input bg-transparent px-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
        aria-invalid={showError}
        aria-describedby={showError ? errorId : undefined}
      >
        <div className="flex shrink-0 items-center gap-1.5">
          {letterSlots.map(({ slot, letter, label }) => (
            <Fragment key={slot === 0 ? "first-letter" : "second-letter"}>
              <button
                type="button"
                aria-label={label}
                aria-haspopup="dialog"
                aria-expanded={pickerOpen}
                onClick={() => openPicker(slot)}
                className={`flex size-8 items-center justify-center rounded-md bg-transparent text-base font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  letter ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {letter || (slot === 0 ? "А" : "Б")}
              </button>
              {slot === 0 ? (
                <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border" />
              ) : null}
            </Fragment>
          ))}
        </div>
        <span aria-hidden="true" className="mx-2 h-6 w-px shrink-0 bg-border" />
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={!lettersComplete}
          maxLength={8}
          placeholder="12345678"
          value={digits}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          onChange={(event) =>
            updateValue(
              firstLetter,
              secondLetter,
              event.target.value.replace(/\D/g, "").slice(0, 8),
            )
          }
          onBlur={() => setTouched(true)}
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
      {showError ? (
        <p id={errorId} className="text-xs text-destructive">
          {messages[locale].invalid}
        </p>
      ) : null}
      <ResponsiveDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title={messages[locale].pickerTitle}
        description={messages[locale].pickerDescription}
        closeLabel={messages[locale].cancel}
        nested
        className="sm:max-w-[30rem]"
        footer={
          <div className="flex justify-end gap-3">
            {value ? (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive hover:text-destructive"
                onClick={clearValue}
              >
                {messages[locale].clear}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => setPickerOpen(false)}>
              {messages[locale].cancel}
            </Button>
            <Button type="button" onClick={saveLetters} disabled={!pendingLettersComplete}>
              {messages[locale].done}
            </Button>
          </div>
        }
      >
        <div className="space-y-5 p-5">
          <fieldset
            aria-label={messages[locale].pickerTitle}
            className="flex min-w-0 overflow-hidden rounded-lg border border-input"
          >
            {([0, 1] as const).map((slot) => {
              const letter = slot === 0 ? pendingLetters.first : pendingLetters.second;
              const isActive = activeLetterSlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={slot === 1 && !firstLetter}
                  aria-label={
                    slot === 0 ? messages[locale].firstLetter : messages[locale].secondLetter
                  }
                  aria-pressed={isActive}
                  onClick={() => setActiveLetterSlot(slot)}
                  className={`flex h-12 min-w-0 flex-1 items-center justify-center text-base font-medium transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                    slot === 0 ? "border-r border-input" : ""
                  } ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-card text-foreground hover:bg-accent"
                  }`}
                >
                  {letter || "—"}
                </button>
              );
            })}
          </fieldset>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-7">
            {MONGOLIAN_CYRILLIC_LETTERS.map((letter) => {
              const selected =
                (activeLetterSlot === 0 && pendingLetters.first === letter) ||
                (activeLetterSlot === 1 && pendingLetters.second === letter);
              return (
                <button
                  key={letter}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => chooseLetter(letter)}
                  className={`flex h-11 items-center justify-center rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-card text-foreground hover:bg-accent"
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </ResponsiveDialog>
    </div>
  );
}
