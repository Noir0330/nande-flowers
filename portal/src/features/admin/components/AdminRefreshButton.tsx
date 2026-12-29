"use client";

import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";

export function AdminRefreshButton({
  queryKeys,
  disabled = false,
}: {
  queryKeys: readonly QueryKey[];
  disabled?: boolean;
}) {
  const { errors } = useAdminErrors();
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    // Let fast responses finish one visible turn without delaying the data update.
    const animationDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 600;
    const results = await Promise.allSettled([
      ...queryKeys.map((queryKey) =>
        queryClient.refetchQueries(
          { queryKey, exact: true, type: "active" },
          { throwOnError: true },
        ),
      ),
      new Promise<void>((resolve) => window.setTimeout(resolve, animationDuration)),
    ]);
    inFlight.current = false;
    setRefreshing(false);
    if (results.some((result) => result.status === "rejected")) {
      toast.error(errors.refresh);
    }
  };

  return (
    <Button
      type="button"
      size="icon-lg"
      variant="outline"
      className={`min-h-11 min-w-11 transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out hover:border-primary/40 hover:shadow-sm motion-safe:active:scale-95 motion-reduce:transition-none ${refreshing ? "motion-safe:scale-95" : ""}`}
      title="Мэдээлэл шинэчлэх"
      aria-label="Мэдээлэл шинэчлэх"
      aria-busy={refreshing}
      disabled={disabled || refreshing}
      onClick={refresh}
    >
      <RefreshCw
        className={
          refreshing ? "motion-safe:animate-spin motion-safe:[animation-duration:600ms]" : undefined
        }
        aria-hidden="true"
      />
    </Button>
  );
}
