"use client";

import { EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AdminItemActionsProps = {
  label: string;
  editLabel: string;
  deleteLabel: string;
  editHref?: string;
  onEdit?: () => void;
  onDelete: () => void | Promise<void>;
  deleteDisabled?: boolean;
  className?: string;
};

const itemClassName =
  "flex cursor-default select-none items-center gap-2 rounded-md px-2 py-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";

export function AdminItemActions({
  label,
  editLabel,
  deleteLabel,
  editHref,
  onEdit,
  onDelete,
  deleteDisabled = false,
  className,
}: AdminItemActionsProps) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className={cn("shrink-0", className)}
          aria-label={label}
          onClick={(event) => event.stopPropagation()}
        >
          <EllipsisVertical aria-hidden="true" />
        </Button>
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align="end"
          sideOffset={4}
          className="z-[100] min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          {editHref ? (
            <DropdownMenuPrimitive.Item asChild className={itemClassName}>
              <Link href={editHref}>
                <Pencil aria-hidden="true" />
                {editLabel}
              </Link>
            </DropdownMenuPrimitive.Item>
          ) : (
            <DropdownMenuPrimitive.Item className={itemClassName} onSelect={onEdit}>
              <Pencil aria-hidden="true" />
              {editLabel}
            </DropdownMenuPrimitive.Item>
          )}
          <DropdownMenuPrimitive.Item
            className={cn(
              itemClassName,
              "text-destructive focus:bg-destructive/10 focus:text-destructive",
            )}
            disabled={deleteDisabled}
            onSelect={() => void onDelete()}
          >
            <Trash2 aria-hidden="true" />
            {deleteLabel}
          </DropdownMenuPrimitive.Item>
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}
