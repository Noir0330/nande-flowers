import type { ReactNode } from "react";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { RequireAuth } from "@/features/auth/components/RequireAuth";

export default function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth permission="admin:access">
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}
