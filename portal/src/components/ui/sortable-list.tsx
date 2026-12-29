"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { Slot } from "radix-ui";
import {
  createContext,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

type SortableListProps = {
  children: ReactNode;
  items: UniqueIdentifier[];
  onMove: (fromIndex: number, toIndex: number) => void;
  strategy?: "vertical" | "rect";
};

export function SortableList({
  children,
  items,
  onMove,
  strategy = "vertical",
}: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const fromIndex = items.indexOf(active.id);
    const toIndex = items.indexOf(over.id);
    if (fromIndex !== -1 && toIndex !== -1) onMove(fromIndex, toIndex);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext
        items={items}
        strategy={strategy === "rect" ? rectSortingStrategy : verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

type SortableItemContextValue = {
  attributes: ReturnType<typeof useSortable>["attributes"];
  listeners: ReturnType<typeof useSortable>["listeners"];
  setActivatorNodeRef: ReturnType<typeof useSortable>["setActivatorNodeRef"];
};

const SortableItemContext = createContext<SortableItemContextValue | null>(null);

type SortableItemProps = {
  children: ReactElement;
  id: UniqueIdentifier;
};

export function SortableItem({ children, id }: SortableItemProps) {
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id });
  const style: CSSProperties = {
    opacity: isDragging ? 0.65 : undefined,
    position: "relative",
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <SortableItemContext.Provider value={{ attributes, listeners, setActivatorNodeRef }}>
      <Slot.Root ref={setNodeRef} style={style} data-dragging={isDragging || undefined}>
        {children}
      </Slot.Root>
    </SortableItemContext.Provider>
  );
}

type SortableDragHandleProps = {
  label: string;
  className?: string;
  size?: "icon" | "icon-sm";
  variant?: "ghost" | "outline";
};

export function SortableDragHandle({
  label,
  className,
  size = "icon",
  variant = "ghost",
}: SortableDragHandleProps) {
  const context = useContext(SortableItemContext);
  if (!context) throw new Error("SortableDragHandle must be used inside SortableItem");

  return (
    <Button
      {...context.attributes}
      {...context.listeners}
      ref={context.setActivatorNodeRef}
      type="button"
      size={size}
      variant={variant}
      className={cn("cursor-grab touch-none active:cursor-grabbing", className)}
      title={label}
      aria-label={label}
    >
      <GripVertical aria-hidden="true" />
    </Button>
  );
}
