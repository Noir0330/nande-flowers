"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/features/auth/hooks/useSession";
import { getAdminHomePath } from "../adminNavigation";
export function AdminHomeScreen() {
  const { session } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session) router.replace(getAdminHomePath(session.permissions));
  }, [router, session]);
  return <Skeleton className="h-32 w-full" />;
}
