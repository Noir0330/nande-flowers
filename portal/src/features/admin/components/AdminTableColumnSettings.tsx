"use client";

import { Columns3, Pin, PinOff, RotateCcw } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { SortableDragHandle, SortableItem, SortableList } from "@/components/ui/sortable-list";

export type AdminTableColumnOption<Column extends string> = {
  value: Column;
  label: string;
};

type AdminTableColumnSettingsProps<Column extends string> = {
  columns: readonly AdminTableColumnOption<Column>[];
  columnOrder: readonly Column[];
  visibleColumns: readonly Column[];
  pinnedColumns: readonly Column[];
  idPrefix: string;
  onColumnVisibleChange: (column: Column, visible: boolean) => void;
  onColumnPinnedChange: (column: Column, pinned: boolean) => void;
  onColumnMove: (fromIndex: number, toIndex: number) => void;
  onClearPinnedColumns: () => void;
  onReset: () => void;
};

export function AdminTableColumnSettings<Column extends string>({
  columns,
  columnOrder,
  visibleColumns,
  pinnedColumns,
  idPrefix,
  onColumnVisibleChange,
  onColumnPinnedChange,
  onColumnMove,
  onClearPinnedColumns,
  onReset,
}: AdminTableColumnSettingsProps<Column>) {
  const labels = new Map(columns.map((column) => [column.value, column.label]));

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Багана тохируулах"
          title="Багана тохируулах"
        >
          <Columns3 aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 max-h-[min(36rem,var(--radix-popover-content-available-height))] w-80 overflow-y-auto rounded-lg border bg-popover p-4 text-popover-foreground shadow-md outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Баганын тохиргоо</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Баганаа харуулах, pin хийх болон чирж дарааллыг солино уу.
              </p>
            </div>
            <div className="flex items-center gap-1">
              {pinnedColumns.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Бүх pin-ийг цэвэрлэх"
                  title="Бүх pin-ийг цэвэрлэх"
                  onClick={onClearPinnedColumns}
                >
                  <PinOff aria-hidden="true" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Анхны дараалалд оруулах"
                title="Анхны дараалалд оруулах"
                onClick={onReset}
              >
                <RotateCcw aria-hidden="true" />
              </Button>
            </div>
          </div>
          <ol className="mt-3 space-y-1 border-t pt-3">
            <SortableList items={[...columnOrder]} onMove={onColumnMove}>
              {columnOrder.map((column) => {
                const checkboxId = `${idPrefix}-column-${column}`;
                const visible = visibleColumns.includes(column);
                const pinned = pinnedColumns.includes(column);
                return (
                  <SortableItem key={column} id={column}>
                    <li className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-muted">
                      <SortableDragHandle
                        label={`${labels.get(column) ?? column} баганыг зөөх`}
                        size="icon-sm"
                      />
                      <Checkbox
                        id={checkboxId}
                        checked={visible}
                        onCheckedChange={(checked) =>
                          onColumnVisibleChange(column, checked === true)
                        }
                      />
                      <Label
                        htmlFor={checkboxId}
                        className="min-w-0 flex-1 cursor-pointer font-normal"
                      >
                        <span className="block truncate">{labels.get(column) ?? column}</span>
                      </Label>
                      <Button
                        type="button"
                        variant={pinned ? "secondary" : "ghost"}
                        size="icon-sm"
                        className={pinned ? "text-primary" : "text-muted-foreground"}
                        disabled={!visible}
                        aria-pressed={pinned}
                        aria-label={`${labels.get(column) ?? column} баганыг ${
                          pinned ? "pin-ээс гаргах" : "pin хийх"
                        }`}
                        title={pinned ? "Pin-ээс гаргах" : "Pin хийх"}
                        onClick={() => onColumnPinnedChange(column, !pinned)}
                      >
                        <Pin aria-hidden="true" className={pinned ? "fill-current" : undefined} />
                      </Button>
                    </li>
                  </SortableItem>
                );
              })}
            </SortableList>
          </ol>
          {pinnedColumns.length >= 3 ? (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Олон pinned багана table-ийн харагдах зайг багасгаж болзошгүй.
            </p>
          ) : null}
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
