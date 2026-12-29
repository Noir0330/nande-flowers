"use client";

import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type SearchableSelectOption = {
  value: string;
  label: string;
  searchText?: string;
  disabled?: boolean;
};

type SearchableSelectProps = {
  id?: string;
  value?: string;
  onValueChange: (value: string) => void;
  onSearchChange?: (search: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  invalid?: boolean;
  wrapLabels?: boolean;
};

function normalize(value: string) {
  return value.trim().toLocaleLowerCase("mn-MN");
}

export function SearchableSelect({
  id,
  value,
  onValueChange,
  onSearchChange,
  options,
  placeholder = "Сонгох",
  searchPlaceholder = "Хайх...",
  emptyText = "Илэрц олдсонгүй",
  disabled = false,
  className,
  ariaLabel,
  invalid = false,
  wrapLabels = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = options.find((option) => option.value === value);
  const filteredOptions = useMemo(() => {
    const query = normalize(search);
    if (!query || onSearchChange) return options;
    return options.filter((option) => normalize(option.searchText ?? option.label).includes(query));
  }, [options, search, onSearchChange]);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) { setSearch(""); onSearchChange?.(""); }
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={changeOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          className={cn(
            "flex h-10 w-fit items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors hover:border-primary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <span
            className={cn(
              "min-w-0",
              wrapLabels ? "whitespace-normal break-words" : "truncate",
              !selected && "text-muted-foreground",
            )}
          >
            {selected?.label ?? placeholder}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          className="z-[100] w-[var(--radix-popover-trigger-width)] min-w-56 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <div className="relative border-b p-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              value={search}
              onChange={(event) => { setSearch(event.target.value); onSearchChange?.(event.target.value); }}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-md bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1" role="listbox">
            {filteredOptions.length ? (
              filteredOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  disabled={option.disabled}
                  className="relative flex w-full items-center rounded-md py-2 pr-8 pl-2 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                  onClick={() => {
                    onValueChange(option.value);
                    changeOpen(false);
                  }}
                >
                  <span
                    className={wrapLabels ? "min-w-0 whitespace-normal break-words" : "truncate"}
                  >
                    {option.label}
                  </span>
                  {option.value === value ? (
                    <Check className="absolute right-2 size-4" aria-hidden="true" />
                  ) : null}
                </button>
              ))
            ) : (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
