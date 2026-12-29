"use client";
import { UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSession } from "@/features/auth/hooks/useSession";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { getAdminHomePath } from "../adminNavigation";
import { AdminAccountMenu } from "./AdminAccountMenu";
import { AdminBrand } from "./AdminBrand";

const copy = {
  mn: { workspace: "Удирдлагын хэсэг", users: "Хэрэглэгчид", profile: "Профайл" },
  en: { workspace: "Administration", users: "Users", profile: "Profile" },
  zh: { workspace: "管理后台", users: "用户", profile: "个人资料" },
};
export function AdminShell({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const { session } = useSession();
  const pathname = usePathname();
  const t = copy[locale];
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href={getAdminHomePath(session?.permissions ?? [])} className="admin-identity">
          <AdminBrand />
        </Link>
        <nav aria-label={t.workspace} className="admin-navigation">
          {session?.permissions.includes("users:read") ? (
            <Link
              href="/admin/users"
              aria-current={pathname.startsWith("/admin/users") ? "page" : undefined}
            >
              <UsersRound size={19} strokeWidth={1.6} aria-hidden="true" />
              <span>{t.users}</span>
            </Link>
          ) : null}
        </nav>
        <div aria-hidden="true" className="admin-sidebar-art" />
        <AdminAccountMenu />
      </aside>
      <div className="admin-workspace">
        <header className="admin-toolbar">
          <div id="admin-page-header" className="admin-page-header-slot">
            <h1 className="admin-page-title admin-page-title-fallback">
              {pathname === "/admin/profile" ? t.profile : t.users}
            </h1>
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
