import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AnnouncementBar } from "@/features/website/components/AnnouncementBar";
import { WebsiteCartProvider } from "@/features/website/components/WebsiteCartProvider";
import { WebsiteFooter } from "@/features/website/components/WebsiteFooter";
import { WebsiteHeader } from "@/features/website/components/WebsiteHeader";
import { websiteCopy } from "@/features/website/data/copy";
import "@/features/website/styles/website.css";

export const metadata: Metadata = {
  title: {
    default: websiteCopy.header.brandName,
    template: `%s | ${websiteCopy.header.brandName}`,
  },
  description: "Nandé — цэцгийн баглаа, сагстай цэцэг, баярын чимэглэл болон сэтгэлтэй бэлгүүд.",
};
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn">
      <body className="website features--button-transition features--zoom-image color-scheme color-scheme--scheme-2">
        <link rel="stylesheet" href="/website/styles/theme.css" precedence="website-theme" />
        <link
          rel="preload"
          href="/website/fonts/PT_Serif-Web-Regular.ttf"
          as="font"
          type="font/ttf"
          crossOrigin="anonymous"
        />
        <a href="#main" className="skip-to-content sr-only">
          {websiteCopy.common.skipToContent}
        </a>
        <WebsiteCartProvider>
          <AnnouncementBar />
          <WebsiteHeader />
          {children}
          <WebsiteFooter />
        </WebsiteCartProvider>
      </body>
    </html>
  );
}
