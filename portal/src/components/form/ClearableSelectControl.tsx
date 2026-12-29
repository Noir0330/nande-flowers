"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ClearableSelectControl({
  children,
  hasValue,
  onClear,
  clearLabel,
  className,
}: {
  children: ReactNode;
  hasValue: boolean;
  onClear: () => void;
  clearLabel: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative min-w-0 w-full [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:truncate",
        hasValue && "[&_[role=combobox]]:pr-16",
        className,
      )}
    >
      {children}
      {hasValue ? (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          className="absolute top-1 right-8 flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            const control =
              event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
                'button[role="combobox"]',
              );
            if (control?.disabled) return;
            control?.focus();
            onClear();
          }}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
