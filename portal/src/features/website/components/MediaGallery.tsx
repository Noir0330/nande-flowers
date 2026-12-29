import type { CSSProperties } from "react";
import type { ShowcaseGallery } from "../data/showcases";
import { WebsiteImage } from "./WebsiteImage";

export function MediaGallery({ gallery, scheme }: { gallery: ShowcaseGallery; scheme: string }) {
  return (
    <section
      id={gallery.id}
      className="shopify-section shopify-section--media-grid website-showcase-gallery"
    >
      <div
        className={`section-spacing color-scheme color-scheme--${scheme}${gallery.bordered ? " bordered-section" : ""}`}
      >
        <div className="container container--lg">
          <div className="section-stack">
            {gallery.title ? (
              <div className="section-header justify-self-center text-center">
                <div className="prose">
                  <h2 className="h2">{gallery.title}</h2>
                  {gallery.credit ? <p>{gallery.credit}</p> : null}
                </div>
              </div>
            ) : null}
            <div className="media-grid">
              {gallery.images.map((image) => (
                <div
                  key={image.asset.src}
                  className="media-grid__item"
                  style={
                    {
                      "--media-grid-item-column-span": image.columnSpan,
                      "--media-grid-item-row-span": image.rowSpan,
                    } as CSSProperties
                  }
                >
                  <div className="content-over-media color-scheme color-scheme--scheme-4 group website-showcase-image">
                    <WebsiteImage
                      asset={image.asset}
                      alt={image.alt}
                      sizes={`(max-width: 699px) 100vw, ${image.columnSpan === 8 ? 840 : image.columnSpan === 4 ? 420 : 315}px`}
                      className="zoom-image group-hover:zoom"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
