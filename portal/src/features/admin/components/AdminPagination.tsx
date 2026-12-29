"use client";

import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n/I18nProvider";

const copy = {
  mn: { label: "Хуудаслалт", previous: "Өмнөх хуудас", next: "Дараагийн хуудас" },
  en: { label: "Pagination", previous: "Previous page", next: "Next page" },
  zh: { label: "分页", previous: "上一页", next: "下一页" },
} as const;

type PageItem = number | "ellipsis-start" | "ellipsis-end";

function pageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const items: PageItem[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) items.push("ellipsis-start");
  for (let current = start; current <= end; current += 1) items.push(current);
  if (end < totalPages - 1) items.push("ellipsis-end");
  items.push(totalPages);
  return items;
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const { locale } = useLocale();
  const t = copy[locale];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (page > totalPages) onPageChange(totalPages);
  }, [onPageChange, page, totalPages]);

  if (total === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label={t.label}
      className="flex flex-col items-center justify-between gap-3 border-t pt-4 sm:flex-row"
    >
      <p className="text-xs text-muted-foreground">
        {start}–{end} / {total}
      </p>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={t.previous}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>

        <span className="min-w-16 text-center text-sm sm:hidden">
          {page} / {totalPages}
        </span>
        <div className="hidden items-center gap-1 sm:flex">
          {pageItems(page, totalPages).map((item) =>
            typeof item === "number" ? (
              <Button
                key={item}
                type="button"
                size="icon"
                variant={item === page ? "default" : "ghost"}
                aria-label={`${t.label}: ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            ) : (
              <span
                key={item}
                className="flex size-8 items-center justify-center text-muted-foreground"
                aria-hidden="true"
              >
                <Ellipsis className="size-4" />
              </span>
            ),
          )}
        </div>

        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={t.next}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
