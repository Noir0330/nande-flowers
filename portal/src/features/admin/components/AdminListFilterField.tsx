import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type AdminListFilterFieldProps = {
  label: ReactNode;
  htmlFor: string;
  children: ReactNode;
  className?: string;
};

export function AdminListFilterField({
  label,
  htmlFor,
  children,
  className,
}: AdminListFilterFieldProps) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="block truncate text-[11px] text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
