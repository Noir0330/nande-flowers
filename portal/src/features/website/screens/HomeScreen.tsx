import Link from "next/link";
import { CollectionCards } from "../components/CollectionCards";
import { HeroSlideshow } from "../components/HeroSlideshow";
import { Testimonials } from "../components/Testimonials";
import { WebsiteImage } from "../components/WebsiteImage";
import { homeFeature, homeIntro } from "../data/home";

export function HomeScreen() {
  return (
    <main id="main" className="anchor">
      <HeroSlideshow />
      <CollectionCards />
      <section
        id="shopify-section-template--31224625594751__rich_text_MnnnBr"
        className="shopify-section shopify-section--rich-text"
      >
        <div className="color-scheme color-scheme--scheme-1 color-scheme--bg-609ecfcfee2f667ac6c12366fc6ece56 section-spacing bordered-section">
          <div className="container container--sm">
            <div className="prose text-center">
              <p className="h6">{homeIntro.eyebrow}</p>
              <p className="h2">{homeIntro.title}</p>
              <div>
                {homeIntro.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <Link prefetch={false} href={homeIntro.href} className="link">
                {homeIntro.action}
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section
        id="shopify-section-template--31224625594751__christmas_box"
        className="shopify-section shopify-section--image-with-text"
      >
        <div className="color-scheme color-scheme--scheme-1 color-scheme--bg-609ecfcfee2f667ac6c12366fc6ece56 bordered-section">
          <div className="image-with-text">
            <picture>
              <WebsiteImage
                asset={homeFeature.image}
                loading="eager"
                alt={homeFeature.alt}
                sizes="(max-width: 699px) 100vw, 50vw"
              />
            </picture>
            <div className="prose text-center sm:text-start">
              <p className="h6">{homeFeature.eyebrow}</p>
              <p className="h2">{homeFeature.title}</p>
              <div>
                {homeFeature.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <Link prefetch={false} href={homeFeature.href} className="link">
                {homeFeature.action}
              </Link>
            </div>
          </div>
        </div>
      </section>
      <Testimonials />
    </main>
  );
}
