"use client";

import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button";
import { ResponsiveDialog } from "./responsive-dialog";
import { SortableDragHandle, SortableItem, SortableList } from "./sortable-list";

export type SortableManagerItem = {
  id: string;
  label: ReactNode;
  description?: ReactNode;
};

type SortableManagerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  closeLabel?: string;
  dragLabel: string;
  removeLabel: string;
  items: SortableManagerItem[];
  onMove: (fromIndex: number, toIndex: number) => void;
  onRemove: (id: string) => void;
  onSelect: (id: string) => void;
  addLabel?: string;
  onAdd?: () => void;
  minimumItems?: number;
};

export function SortableManagerDialog({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  dragLabel,
  removeLabel,
  items,
  onMove,
  onRemove,
  onSelect,
  addLabel,
  onAdd,
  minimumItems = 1,
}: SortableManagerDialogProps) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      closeLabel={closeLabel}
      className="max-w-3xl"
      footer={
        addLabel && onAdd ? (
          <Button type="button" onClick={onAdd}>
            <Plus aria-hidden="true" />
            {addLabel}
          </Button>
        ) : undefined
      }
    >
      <ol className="space-y-2 p-5" aria-label={title?.toString()}>
        <SortableList items={items.map((item) => item.id)} onMove={onMove}>
          {items.map((item, index) => (
            <SortableItem id={item.id} key={item.id}>
              <li className="flex min-h-16 items-center gap-3 rounded-xl border bg-card px-3 py-2">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <button
                  className="min-w-0 flex-1 text-left"
                  type="button"
                  onClick={() => onSelect(item.id)}
                >
                  <span className="block truncate font-medium">{item.label}</span>
                  {item.description ? (
                    <span className="block truncate text-sm text-muted-foreground">
                      {item.description}
                    </span>
                  ) : null}
                </button>
                <SortableDragHandle label={dragLabel} />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  aria-label={removeLabel}
                  title={removeLabel}
                  disabled={items.length <= minimumItems}
                  onClick={() => onRemove(item.id)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            </SortableItem>
          ))}
        </SortableList>
      </ol>
    </ResponsiveDialog>
  );
}
