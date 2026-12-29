"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AdminPageHeaderProps = {
  title: string;
  badge?: ReactNode;
  description?: ReactNode;
  className?: string;
  actions?: ReactNode;
  back?: { href: string; label: string };
};

export function AdminPageHeader({
  title,
  badge,
  description,
  className,
  actions,
  back,
}: AdminPageHeaderProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setTarget(document.getElementById("admin-page-header"));
  }, []);

  if (!target) return null;

  return createPortal(
    <div className={cn("admin-page-header-content", className)}>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          {back ? (
            <Button asChild size="icon-lg" variant="ghost" className="-ml-2" title={back.label}>
              <Link href={back.href} aria-label={back.label}>
                <ArrowLeft aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
          <h1 className="admin-page-title">{title}</h1>
          {badge}
        </div>
        {description ? (
          <div data-slot="admin-page-description" className="mt-1.5 text-xs text-muted-foreground">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? <div className="admin-page-actions">{actions}</div> : null}
    </div>,
    target,
  );
}
