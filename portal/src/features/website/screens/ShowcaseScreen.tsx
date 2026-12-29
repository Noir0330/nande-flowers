import Link from "next/link";
import { MediaGallery } from "../components/MediaGallery";
import { ShowcaseHero } from "../components/ShowcaseHero";
import type { InformationPage } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import type { ShowcasePage } from "../data/showcases";

export function ShowcaseScreen({
  page,
  showcase,
}: {
  page: InformationPage;
  showcase: ShowcasePage;
}) {
  return (
    <main
      id="main"
      className="anchor website-showcase-page"
      data-gallery-layout={showcase.galleryLayout}
    >
      <ShowcaseHero hero={showcase.hero} />
      <section id={showcase.introId} className="shopify-section shopify-section--rich-text">
        <div
          className={`color-scheme color-scheme--${showcase.scheme} section-spacing bordered-section`}
        >
          <div className={showcase.introContainer}>
            <div className="prose text-center">
              <h1 className="h1">{page.title}</h1>
              <div>
                {page.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <div className="button-group justify-center">
                <Link prefetch={false} href={showcase.contactHref} className="button">
                  {websiteCopy.showcase.consultation}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      {showcase.galleries.map((gallery) => (
        <MediaGallery key={gallery.id} gallery={gallery} scheme={showcase.scheme} />
      ))}
    </main>
  );
}
