"use client";

import { useEffect, useState } from "react";

type StoredPreferences = {
  order?: unknown;
  visible?: unknown;
  pinned?: unknown;
};

type AdminTableColumnPreferencesOptions<Column extends string> = {
  columns: readonly Column[];
  defaultVisibleColumns?: readonly Column[];
  legacyColumnAliases?: Readonly<Record<string, Column | readonly Column[]>>;
  storageKey: string;
};

function normalizeColumns<Column extends string>(
  values: unknown[],
  columns: readonly Column[],
  legacyColumnAliases?: Readonly<Record<string, Column | readonly Column[]>>,
) {
  return Array.from(
    new Set(
      values.flatMap((value): Column[] => {
        if (typeof value !== "string") return [];
        const column =
          legacyColumnAliases?.[value] ?? columns.find((candidate) => candidate === value);
        const candidates = typeof column === "string" ? [column] : (column ?? []);
        return candidates.filter((candidate) => columns.includes(candidate));
      }),
    ),
  );
}

export function useAdminTableColumnPreferences<Column extends string>({
  columns,
  defaultVisibleColumns = columns,
  legacyColumnAliases,
  storageKey,
}: AdminTableColumnPreferencesOptions<Column>) {
  const [columnOrder, setColumnOrder] = useState<Column[]>([...columns]);
  const [visibleColumns, setVisibleColumns] = useState<Column[]>([...defaultVisibleColumns]);
  const [pinnedColumns, setPinnedColumns] = useState<Column[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null") as StoredPreferences;
      if (!stored || typeof stored !== "object") return;

      if (Array.isArray(stored.order)) {
        const validOrder = normalizeColumns(stored.order, columns, legacyColumnAliases);
        setColumnOrder([
          ...validOrder,
          ...columns.filter((column) => !validOrder.includes(column)),
        ]);
      }

      const nextVisible = Array.isArray(stored.visible)
        ? normalizeColumns(stored.visible, columns, legacyColumnAliases)
        : [...defaultVisibleColumns];
      setVisibleColumns(nextVisible);

      if (Array.isArray(stored.pinned)) {
        setPinnedColumns(
          normalizeColumns(stored.pinned, columns, legacyColumnAliases).filter((column) =>
            nextVisible.includes(column),
          ),
        );
      }
    } catch {
      // The default table remains usable when browser storage is unavailable.
    }
  }, [columns, defaultVisibleColumns, legacyColumnAliases, storageKey]);

  const store = (
    order: readonly Column[],
    visible: readonly Column[],
    pinned: readonly Column[],
  ) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ order, visible, pinned }));
    } catch {
      // Preferences remain usable for the current session when storage is unavailable.
    }
  };

  const setColumnVisible = (column: Column, visible: boolean) => {
    const nextPinned = visible
      ? pinnedColumns
      : pinnedColumns.filter((candidate) => candidate !== column);
    if (!visible) setPinnedColumns(nextPinned);

    setVisibleColumns((current) => {
      const next = visible
        ? columnOrder.filter((candidate) => candidate === column || current.includes(candidate))
        : current.filter((candidate) => candidate !== column);
      store(columnOrder, next, nextPinned);
      return next;
    });
  };

  const setColumnPinned = (column: Column, pinned: boolean) => {
    if (pinned && !visibleColumns.includes(column)) return;
    setPinnedColumns((current) => {
      const next = pinned
        ? columnOrder.filter((candidate) => candidate === column || current.includes(candidate))
        : current.filter((candidate) => candidate !== column);
      store(columnOrder, visibleColumns, next);
      return next;
    });
  };

  const clearPinnedColumns = () => {
    setPinnedColumns([]);
    store(columnOrder, visibleColumns, []);
  };

  const moveColumn = (fromIndex: number, toIndex: number) => {
    setColumnOrder((current) => {
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return current;
      next.splice(toIndex, 0, moved);
      store(next, visibleColumns, pinnedColumns);
      return next;
    });
  };

  const resetColumns = () => {
    const nextOrder = [...columns];
    const nextVisible = [...defaultVisibleColumns];
    setColumnOrder(nextOrder);
    setVisibleColumns(nextVisible);
    setPinnedColumns([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // The reset still applies for the current session when storage is unavailable.
    }
  };

  const orderedVisibleColumns = [
    ...columnOrder.filter(
      (column) => visibleColumns.includes(column) && pinnedColumns.includes(column),
    ),
    ...columnOrder.filter(
      (column) => visibleColumns.includes(column) && !pinnedColumns.includes(column),
    ),
  ];

  return {
    columnOrder,
    visibleColumns,
    pinnedColumns,
    orderedVisibleColumns,
    setColumnVisible,
    setColumnPinned,
    clearPinnedColumns,
    moveColumn,
    resetColumns,
  };
}
