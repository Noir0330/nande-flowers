import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminFormValidation } from "@/components/form/AdminFormValidation";
import { env } from "@/lib/env";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import "../admin-globals.css";
import { Providers } from "../providers";

export const metadata: Metadata = { title: env.NEXT_PUBLIC_APP_NAME };

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn" className="font-sans" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Providers>
          <I18nProvider>
            <AdminFormValidation />
            {children}
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
