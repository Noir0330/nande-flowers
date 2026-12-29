import en from "./messages/en.json";
import mn from "./messages/mn.json";
import zh from "./messages/zh.json";

export const locales = ["mn", "en", "zh"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "mn";

export const intlMessages = {
  en: { language: en.language },
  mn: { language: mn.language },
  zh: { language: zh.language },
} satisfies Record<Locale, { language: typeof mn.language }>;

export const localeHtmlLang: Record<Locale, string> = {
  mn: "mn",
  en: "en",
  zh: "zh-CN",
};

export function isLocale(value: string | null): value is Locale {
  return locales.some((locale) => locale === value);
}

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: (typeof intlMessages)["mn"];
  }
}
