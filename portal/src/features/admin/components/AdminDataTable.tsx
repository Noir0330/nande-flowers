"use client";

import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AdminDataTableColumn<Row> = {
  id: string;
  header: ReactNode;
  headerAriaLabel?: string;
  width?: number;
  headerClassName?: string;
  cellClassName?: string;
  stopRowActivation?: boolean;
  pinned?: boolean;
  cell: (row: Row, index: number) => ReactNode;
};

type AdminDataTableProps<Row> = {
  rows: readonly Row[];
  columns: readonly AdminDataTableColumn<Row>[];
  getRowKey: (row: Row) => string;
  emptyMessage: ReactNode;
  className?: string;
  tableClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
  headerCellClassName?: string;
  cellClassName?: string;
  rowClassName?: string | ((row: Row) => string | undefined);
  onRowActivate?: (row: Row) => void;
  getRowAriaLabel?: (row: Row) => string;
  renderRowDetails?: (row: Row) => ReactNode;
  rowDetailsClassName?: string;
};

export function AdminDataTable<Row>({
  rows,
  columns,
  getRowKey,
  emptyMessage,
  className,
  tableClassName,
  headerClassName,
  bodyClassName,
  headerCellClassName,
  cellClassName,
  rowClassName,
  onRowActivate,
  getRowAriaLabel,
  renderRowDetails,
  rowDetailsClassName,
}: AdminDataTableProps<Row>) {
  const minWidth = columns.reduce((total, column) => total + (column.width ?? 160), 0);
  let pinnedOffset = 0;
  const pinnedOffsets = new Map<string, number>();
  for (const column of columns) {
    if (!column.pinned) continue;
    pinnedOffsets.set(column.id, pinnedOffset);
    pinnedOffset += column.width ?? 160;
  }
  const lastPinnedColumnId = [...columns].reverse().find((column) => column.pinned)?.id;

  return (
    <div className={cn("@container/table overflow-x-auto", className)}>
      <table
        className={cn("w-full border-collapse text-left text-sm", tableClassName)}
        style={{ minWidth }}
      >
        <thead
          className={cn("border-b bg-muted/50 text-xs text-muted-foreground", headerClassName)}
        >
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                aria-label={column.headerAriaLabel}
                className={cn(
                  "px-4 py-3 font-medium",
                  column.pinned && "sticky z-30 bg-muted",
                  column.id === lastPinnedColumnId && "shadow-[5px_0_8px_-7px_rgba(0,0,0,0.45)]",
                  headerCellClassName,
                  column.headerClassName,
                )}
                style={{ width: column.width, left: pinnedOffsets.get(column.id) }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn("divide-y", bodyClassName)}>
          {rows.length ? (
            rows.map((row, index) => {
              const resolvedRowClassName =
                typeof rowClassName === "function" ? rowClassName(row) : rowClassName;
              const details = renderRowDetails?.(row);
              return (
                <Fragment key={getRowKey(row)}>
                  <tr
                    tabIndex={onRowActivate ? 0 : undefined}
                    aria-label={getRowAriaLabel?.(row)}
                    className={cn(
                      "group",
                      details && "border-b-0!",
                      onRowActivate &&
                        "cursor-pointer transition-colors hover:bg-muted/35 focus-visible:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                      resolvedRowClassName,
                    )}
                    onClick={onRowActivate ? () => onRowActivate(row) : undefined}
                    onKeyDown={
                      onRowActivate
                        ? (event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onRowActivate(row);
                            }
                          }
                        : undefined
                    }
                  >
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={cn(
                          "px-4 py-4",
                          details && "pb-1",
                          column.pinned && "sticky z-20 bg-card group-hover:bg-muted",
                          column.id === lastPinnedColumnId &&
                            "shadow-[5px_0_8px_-7px_rgba(0,0,0,0.45)]",
                          cellClassName,
                          column.cellClassName,
                        )}
                        style={{ width: column.width, left: pinnedOffsets.get(column.id) }}
                        onClick={
                          column.stopRowActivation ? (event) => event.stopPropagation() : undefined
                        }
                        onKeyDown={
                          column.stopRowActivation ? (event) => event.stopPropagation() : undefined
                        }
                      >
                        {column.cell(row, index)}
                      </td>
                    ))}
                  </tr>
                  {details ? (
                    <tr className={resolvedRowClassName}>
                      <td colSpan={columns.length} className="px-3 pt-0 pb-3">
                        <div
                          className={cn(
                            "sticky left-3 w-[min(56rem,calc(100cqw-1.5rem))]",
                            rowDetailsClassName,
                          )}
                        >
                          {details}
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })
          ) : (
            <tr>
              <td colSpan={columns.length} className="px-4 py-14 text-center text-muted-foreground">
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
