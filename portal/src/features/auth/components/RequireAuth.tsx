"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import type { Permission } from "@/api/generated/contracts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { useSession } from "../hooks/useSession";

const copy = {
  mn: {
    error: "Нэвтрэлтийг шалгаж чадсангүй.",
    help: "Холболтоо шалгаад дахин оролдоно уу.",
    retry: "Дахин оролдох",
    forbidden: "Энэ хэсэгт хандах эрх байхгүй байна.",
    back: "Нүүр хуудас руу буцах",
  },
  en: {
    error: "We could not verify your sign-in.",
    help: "Check your connection and try again.",
    retry: "Try again",
    forbidden: "You do not have permission to access this area.",
    back: "Return to the website",
  },
  zh: {
    error: "无法验证登录状态。",
    help: "请检查网络连接后重试。",
    retry: "重试",
    forbidden: "您无权访问此区域。",
    back: "返回网站",
  },
} as const;

function AuthFallback() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

function AuthErrorFallback({ retry }: { retry: () => void }) {
  const { locale } = useLocale();
  const t = copy[locale];
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-medium text-sm">{t.error}</p>
      <p className="text-muted-foreground text-sm">{t.help}</p>
      <Button type="button" variant="outline" onClick={retry}>
        {t.retry}
      </Button>
    </div>
  );
}

/** The API enforces permissions; this guard handles the browser navigation. */
export function RequireAuth({
  children,
  permission,
}: {
  children: ReactNode;
  permission?: Permission;
}) {
  const { session, isAuthenticated, isError, isLoading, refetch } = useSession();
  const { locale } = useLocale();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isError && !isAuthenticated) router.replace("/login");
  }, [isLoading, isError, isAuthenticated, router]);

  if (isLoading) {
    return <AuthFallback />;
  }

  if (isError) {
    return <AuthErrorFallback retry={() => void refetch()} />;
  }

  if (!isAuthenticated) return <AuthFallback />;

  if (permission && !session?.permissions.includes(permission)) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-medium">{copy[locale].forbidden}</p>
        <Button type="button" variant="outline" onClick={() => router.replace("/")}>
          {copy[locale].back}
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
