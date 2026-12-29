"use client";

import { ChevronUp, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useSession } from "@/features/auth/hooks/useSession";
import { useLocale } from "@/lib/i18n/I18nProvider";

const copy = {
  mn: {
    profile: "Профайл",
    logout: "Гарах",
    noRole: "Role оноогоогүй",
  },
  en: {
    profile: "Profile",
    logout: "Sign out",
    noRole: "No role",
  },
  zh: {
    profile: "个人资料",
    logout: "退出",
    noRole: "未分配角色",
  },
} as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AdminAccountMenu() {
  const { locale } = useLocale();
  const { session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const t = copy[locale];
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!menuRef.current?.contains(target) && !target.closest('[data-slot="select-content"]')) {
        menuRef.current?.removeAttribute("open");
      }
    };

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  if (!session) return null;

  const signOut = async () => {
    await logout.mutateAsync();
    router.replace("/");
  };

  return (
    <details
      key={pathname}
      ref={menuRef}
      className="admin-account-menu"
      data-active={pathname === "/admin/profile" || undefined}
    >
      <summary className="admin-account-trigger">
        <span className="admin-account-avatar" aria-hidden="true">
          {session.user.avatarUrl ? (
            // biome-ignore lint/performance/noImgElement: avatar is served by the configured object store.
            <img src={session.user.avatarUrl} alt="" className="admin-account-image" />
          ) : (
            <span className="admin-account-initials">{initials(session.user.name)}</span>
          )}
          <UserRound className="admin-account-mobile-icon" />
        </span>
        <span className="admin-account-copy">
          <strong>{session.user.name}</strong>
          <small>{session.role?.name ?? t.noRole}</small>
        </span>
        <ChevronUp className="admin-account-chevron" aria-hidden="true" />
        <span className="admin-account-mobile-label">{t.profile}</span>
      </summary>

      <div className="admin-account-popover">
        <div className="admin-account-summary">
          <strong>{session.user.name}</strong>
          <span>{session.user.email}</span>
        </div>
        <Link href="/admin/profile" className="admin-account-item">
          <Settings aria-hidden="true" />
          {t.profile}
        </Link>
        <button
          type="button"
          className="admin-account-item"
          disabled={logout.isPending}
          onClick={() => void signOut()}
        >
          <LogOut aria-hidden="true" />
          {t.logout}
        </button>
      </div>
    </details>
  );
}
