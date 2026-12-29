import Link from "next/link";
import { PageHeading } from "../components/PageHeading";
import { WebsiteImage } from "../components/WebsiteImage";
import type { InformationPage } from "../data/catalog";
import { websiteCopy } from "../data/copy";

export function InformationScreen({ page }: { page: InformationPage }) {
  return (
    <main id="main" className="anchor">
      <PageHeading title={page.title} />
      <section className="shopify-section website-information-page">
        <div className="container container--md">
          <div className="website-information-grid">
            <WebsiteImage
              asset={page.image}
              alt={page.title}
              loading="eager"
              sizes="(max-width: 999px) 100vw, 50vw"
            />
            <div className="prose">
              {page.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <Link prefetch={false} href="/collections/flowers" className="link">
                {websiteCopy.collections.exploreFlowers}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
