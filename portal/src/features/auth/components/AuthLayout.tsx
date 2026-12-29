import Link from "next/link";
import type { ReactNode } from "react";
import { AdminBrand } from "@/features/admin/components/AdminBrand";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-layout">
      <aside className="auth-art">
        <Link href="/">
          <AdminBrand />
        </Link>
        <p>Administration</p>
      </aside>
      <main className="auth-main">
        <div>
          <Link href="/" className="auth-mobile-brand">
            <AdminBrand />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
