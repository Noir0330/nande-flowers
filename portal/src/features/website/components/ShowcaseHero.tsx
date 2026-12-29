import type { CSSProperties } from "react";
import type { ShowcasePage } from "../data/showcases";
import { WebsiteImage } from "./WebsiteImage";

export function ShowcaseHero({ hero }: { hero: ShowcasePage["hero"] }) {
  return (
    <section id={hero.id} className="shopify-section shopify-section--slideshow">
      <div className="slideshow website-showcase-hero">
        <div className="slideshow__slide is-selected">
          <div
            className={`content-over-media content-over-media--${hero.size}`}
            style={{ "--content-over-media-gradient-overlay": hero.gradient } as CSSProperties}
          >
            <picture>
              <WebsiteImage
                asset={hero.asset}
                alt={hero.alt}
                loading="eager"
                fetchPriority="high"
                sizes="100vw"
                style={{ objectPosition: hero.position }}
              />
            </picture>
          </div>
        </div>
      </div>
    </section>
  );
}
