"use client";

import { ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { AdminListFilterField } from "./AdminListFilterField";

const copy = {
  mn: {
    filters: "Шүүлтүүр",
    description: "Нөхцөлөө сонгоод Хэрэглэх товчийг дарна уу.",
    apply: "Хэрэглэх",
    clear: "Цэвэрлэх",
    reset: "Шүүлтүүр цэвэрлэх",
    close: "Хаах",
    expand: "Дэлгэх",
    collapse: "Хураах",
    expandFilters: "Шүүлтүүр дэлгэх",
    collapseFilters: "Шүүлтүүр хураах",
  },
  en: {
    filters: "Filters",
    description: "Choose your filters, then select Apply.",
    apply: "Apply",
    clear: "Clear",
    reset: "Clear filters",
    close: "Close",
    expand: "Expand",
    collapse: "Collapse",
    expandFilters: "Expand filters",
    collapseFilters: "Collapse filters",
  },
  zh: {
    filters: "筛选",
    description: "选择筛选条件后点击应用。",
    apply: "应用",
    clear: "清除",
    reset: "清除筛选",
    close: "关闭",
    expand: "展开",
    collapse: "收起",
    expandFilters: "展开筛选",
    collapseFilters: "收起筛选",
  },
} as const;

type FilterContext<Value> = {
  value: Value;
  setFilter: (patch: Partial<Value>) => void;
  isMobile: boolean;
  idPrefix: string;
  search: ReactNode;
};

type AdminListFiltersProps<Value> = {
  value: Value;
  onChange: (value: Value) => void;
  clearValue: Value;
  activeFilterCount: number;
  mobileActiveFilterCount: number;
  desktopVisible: boolean;
  desktopCollapsed?: boolean;
  onDesktopCollapsedChange?: (collapsed: boolean) => void;
  desktopCardSize?: "default" | "sm";
  desktopResetPlacement?: "inline" | "footer";
  headerActions?: ReactNode;
  search?: {
    label: string;
    placeholder: string;
    value: string;
    onChange: (value: string) => void;
    desktopVisible: boolean;
  };
  children: (context: FilterContext<Value>) => ReactNode;
};

/** Desktop fields stay inline; mobile edits are committed together on Apply. */
export function AdminListFilters<Value extends object>({
  value,
  onChange,
  clearValue,
  activeFilterCount,
  mobileActiveFilterCount,
  desktopVisible,
  desktopCollapsed = false,
  onDesktopCollapsedChange,
  desktopCardSize = "sm",
  desktopResetPlacement = "inline",
  headerActions,
  search,
  children,
}: AdminListFiltersProps<Value>) {
  const { locale } = useLocale();
  const t = copy[locale];
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const desktopFiltersId = `${id}-desktop-filters`;
  const collapsed = Boolean(onDesktopCollapsedChange && desktopCollapsed);
  const resetButton =
    activeFilterCount > 0 ? (
      <Button
        type="button"
        variant="ghost"
        size={desktopResetPlacement === "footer" ? "sm" : "icon"}
        className={
          desktopResetPlacement === "footer"
            ? "h-9 gap-2 px-2 text-xs text-muted-foreground hover:text-primary"
            : undefined
        }
        aria-label={t.reset}
        onClick={() => onChange(clearValue)}
      >
        <X aria-hidden="true" />
        {desktopResetPlacement === "footer" ? t.reset : null}
      </Button>
    ) : null;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 640px)");
    const closeOnDesktop = () => {
      if (mediaQuery.matches) setOpen(false);
    };
    mediaQuery.addEventListener("change", closeOnDesktop);
    return () => mediaQuery.removeEventListener("change", closeOnDesktop);
  }, []);

  const searchField = (mobile: boolean) => {
    if (!search) return null;
    const searchId = `${id}-${mobile ? "mobile" : "desktop"}-search`;
    return (
      <AdminListFilterField
        label={search.label}
        htmlFor={searchId}
        className={mobile ? "min-w-0 flex-1" : "sm:col-span-2"}
      >
        <div className="relative">
          <Search
            className="absolute top-2.5 left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id={searchId}
            className="h-10 pl-9"
            placeholder={search.placeholder}
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
          />
        </div>
      </AdminListFilterField>
    );
  };

  return (
    <>
      {desktopVisible ? (
        <Card size={desktopCardSize} className="hidden sm:flex">
          {onDesktopCollapsedChange ? (
            <div
              data-collapsed={collapsed}
              className="flex items-center justify-between gap-3 px-(--card-spacing) data-[collapsed=false]:border-b data-[collapsed=false]:pb-3"
            >
              <div className="flex items-center gap-2 text-sm font-medium">
                <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />
                {t.filters}
                {activeFilterCount > 0 ? (
                  <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                {headerActions ? (
                  <div className="flex items-center border-r pr-3">{headerActions}</div>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-2 rounded-md px-3 text-[0.8125rem] text-muted-foreground shadow-xs aria-expanded:bg-background aria-expanded:text-muted-foreground"
                  aria-label={collapsed ? t.expandFilters : t.collapseFilters}
                  aria-expanded={!collapsed}
                  aria-controls={desktopFiltersId}
                  onClick={() => onDesktopCollapsedChange(!collapsed)}
                >
                  {collapsed ? t.expand : t.collapse}
                  {collapsed ? (
                    <ChevronDown aria-hidden="true" />
                  ) : (
                    <ChevronUp aria-hidden="true" />
                  )}
                </Button>
              </div>
            </div>
          ) : null}
          <CardContent id={desktopFiltersId} hidden={collapsed}>
            <div className="flex items-start gap-3">
              {children({
                value,
                setFilter: (patch) => onChange({ ...value, ...patch }),
                isMobile: false,
                idPrefix: `${id}-desktop`,
                search: search?.desktopVisible ? searchField(false) : null,
              })}
              {desktopResetPlacement === "inline" ? resetButton : null}
            </div>
            {desktopResetPlacement === "footer" && resetButton ? (
              <div className="mt-3 flex justify-end">{resetButton}</div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      <div className="flex items-end gap-2 sm:hidden">
        {searchField(true)}
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            setDraft(value);
            setOpen(true);
          }}
        >
          <SlidersHorizontal aria-hidden="true" />
          {t.filters}
          {mobileActiveFilterCount > 0 ? (
            <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
              {mobileActiveFilterCount}
            </span>
          ) : null}
        </Button>
      </div>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={t.filters}
        description={t.description}
        closeLabel={t.close}
        bodyClassName="px-5 pt-5"
        footer={
          <div className="flex gap-3 pb-[env(safe-area-inset-bottom)]">
            <Button type="button" variant="outline" onClick={() => setDraft(clearValue)}>
              {t.clear}
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              {t.apply}
            </Button>
          </div>
        }
      >
        {open
          ? children({
              value: draft,
              setFilter: (patch) => setDraft((current) => ({ ...current, ...patch })),
              isMobile: true,
              idPrefix: `${id}-mobile`,
              search: null,
            })
          : null}
      </ResponsiveDialog>
    </>
  );
}
