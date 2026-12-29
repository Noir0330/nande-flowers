"use client";

import { useEffect, useState } from "react";

const emptyFilters: readonly never[] = [];

type AdminListFilterPreferencesOptions<Filter extends string> = {
  filters: readonly Filter[];
  defaultVisibleFilters: readonly Filter[];
  filterStorageKey: string;
  legacyFilterStorageKey?: string;
  legacyFilterAliases?: Readonly<Record<string, readonly Filter[]>>;
  newlyAddedFilters?: readonly Filter[];
  panelStorageKey: string;
};

export function useAdminListFilterPreferences<Filter extends string>({
  filters,
  defaultVisibleFilters,
  filterStorageKey,
  legacyFilterStorageKey,
  legacyFilterAliases,
  newlyAddedFilters = emptyFilters,
  panelStorageKey,
}: AdminListFilterPreferencesOptions<Filter>) {
  const [visibleFilters, setVisibleFilters] = useState<Filter[]>([...defaultVisibleFilters]);
  const [filtersVisible, setFiltersVisible] = useState(true);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);

  useEffect(() => {
    try {
      const storedFilters = JSON.parse(localStorage.getItem(filterStorageKey) ?? "null");
      if (Array.isArray(storedFilters)) {
        setVisibleFilters([
          ...new Set(
            storedFilters.flatMap((value): Filter[] => {
              if (typeof value !== "string") return [];
              return [...(legacyFilterAliases?.[value] ?? [value as Filter])].filter((filter) =>
                filters.includes(filter),
              );
            }),
          ),
        ]);
      } else if (legacyFilterStorageKey) {
        const legacyFilters = JSON.parse(localStorage.getItem(legacyFilterStorageKey) ?? "null");
        if (Array.isArray(legacyFilters)) {
          const migratedFilters = [
            ...new Set([
              ...legacyFilters.filter((value): value is Filter =>
                filters.includes(value as Filter),
              ),
              ...newlyAddedFilters,
            ]),
          ];
          setVisibleFilters(migratedFilters);
          localStorage.setItem(filterStorageKey, JSON.stringify(migratedFilters));
        }
      }

      const storedPanelVisibility = localStorage.getItem(panelStorageKey);
      if (storedPanelVisibility !== null) {
        setFiltersVisible(storedPanelVisibility === "true");
      }
      setFiltersCollapsed(localStorage.getItem(`${panelStorageKey}-collapsed`) === "true");
    } catch {
      // The default layout remains usable when browser storage is unavailable.
    }
  }, [
    filterStorageKey,
    filters,
    legacyFilterStorageKey,
    legacyFilterAliases,
    newlyAddedFilters,
    panelStorageKey,
  ]);

  const setFilterVisible = (filter: Filter, visible: boolean) => {
    setVisibleFilters((current) => {
      const next = visible
        ? filters.filter((candidate) => candidate === filter || current.includes(candidate))
        : current.filter((candidate) => candidate !== filter);

      try {
        localStorage.setItem(filterStorageKey, JSON.stringify(next));
      } catch {
        // Visibility remains usable for the current session when storage is unavailable.
      }

      return [...next];
    });
  };

  const setFilterPanelVisible = (visible: boolean) => {
    setFiltersVisible(visible);
    try {
      localStorage.setItem(panelStorageKey, String(visible));
    } catch {
      // Visibility remains usable for the current session when storage is unavailable.
    }
  };

  const setFilterPanelCollapsed = (collapsed: boolean) => {
    setFiltersCollapsed(collapsed);
    try {
      localStorage.setItem(`${panelStorageKey}-collapsed`, String(collapsed));
    } catch {
      // Collapsing remains usable for the current session when storage is unavailable.
    }
  };

  return {
    visibleFilters,
    filtersVisible,
    filtersCollapsed,
    setFilterVisible,
    setFilterPanelVisible,
    setFilterPanelCollapsed,
  };
}
