"use client";

import { SlidersHorizontal } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type FilterOption<Filter extends string> = {
  value: Filter;
  label: string;
};

type AdminListFilterSettingsProps<Filter extends string> = {
  filters: readonly FilterOption<Filter>[];
  visibleFilters: readonly Filter[];
  filtersVisible: boolean;
  activeFilterCount: number;
  idPrefix: string;
  onFilterVisibleChange: (filter: Filter, visible: boolean) => void;
  onFiltersVisibleChange: (visible: boolean) => void;
};

export function AdminListFilterSettings<Filter extends string>({
  filters,
  visibleFilters,
  filtersVisible,
  activeFilterCount,
  idPrefix,
  onFilterVisibleChange,
  onFiltersVisibleChange,
}: AdminListFilterSettingsProps<Filter>) {
  const panelId = `${idPrefix}-filter-panel-visible`;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="relative hidden sm:inline-flex"
          aria-label="Шүүлтүүр тохируулах"
          title="Шүүлтүүр тохируулах"
        >
          <SlidersHorizontal aria-hidden="true" />
          {activeFilterCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">
              {activeFilterCount}
            </span>
          ) : null}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 max-h-[min(32rem,var(--radix-popover-content-available-height))] w-80 overflow-y-auto rounded-lg border bg-popover p-4 text-popover-foreground shadow-md outline-none"
        >
          <div className="mb-3">
            <p className="text-sm font-semibold">Шүүлтүүр</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Шүүлтүүрийн хэсэг болон харагдах талбаруудыг тохируулна уу.
            </p>
          </div>
          <div className="mb-3 flex items-center justify-between gap-4 rounded-lg border bg-muted/30 p-3">
            <Label htmlFor={panelId} className="cursor-pointer font-medium">
              Шүүлтүүр харуулах
            </Label>
            <Switch
              id={panelId}
              checked={filtersVisible}
              onCheckedChange={onFiltersVisibleChange}
            />
          </div>
          <div className="space-y-1 border-t pt-3">
            <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
              Харагдах талбарууд
            </p>
            {filters.map((filter) => {
              const checkboxId = `${idPrefix}-filter-${filter.value}`;
              return (
                <div
                  key={filter.value}
                  className="flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={visibleFilters.includes(filter.value)}
                    onCheckedChange={(checked) =>
                      onFilterVisibleChange(filter.value, checked === true)
                    }
                  />
                  <Label htmlFor={checkboxId} className="flex-1 cursor-pointer font-normal">
                    {filter.label}
                  </Label>
                </div>
              );
            })}
          </div>
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
