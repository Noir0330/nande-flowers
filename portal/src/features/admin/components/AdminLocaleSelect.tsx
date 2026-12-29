"use client";

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useLocale } from "@/lib/i18n/I18nProvider";

const localeOptions = {
  mn: { flag: "🇲🇳", name: "Монгол" },
  en: { flag: "🇬🇧", name: "English" },
  zh: { flag: "🇨🇳", name: "中文" },
} as const;

export function AdminLocaleSelect({ label }: { label: string }) {
  const { locale, selectLocale } = useLocale();
  const selectedLocale = localeOptions[locale];

  return (
    <Select value={locale} onValueChange={(value) => selectLocale(value as typeof locale)}>
      <SelectTrigger
        className="admin-locale-select h-12 w-full rounded-xl px-3 data-[state=open]:border-primary data-[state=open]:ring-3 data-[state=open]:ring-ring/20"
        aria-label={label}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="text-xl leading-none" aria-hidden="true">
            {selectedLocale.flag}
          </span>
          <span className="truncate font-medium">{selectedLocale.name}</span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {Object.entries(localeOptions).map(([value, option]) => (
          <SelectItem key={value} value={value} className="py-2.5">
            <span className="flex items-center gap-3">
              <span className="text-xl leading-none" aria-hidden="true">
                {option.flag}
              </span>
              <span className="font-medium">{option.name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
