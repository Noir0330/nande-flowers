"use client";

import { type CSSProperties, useState } from "react";
import { websiteCopy } from "../data/copy";
import type { ShowcaseGallery } from "../data/showcases";
import { ImageLightbox } from "./ImageLightbox";
import { WebsiteImage } from "./WebsiteImage";

export function MediaGallery({ gallery, scheme }: { gallery: ShowcaseGallery; scheme: string }) {
  const [zoom, setZoom] = useState<number | null>(null);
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
              {gallery.images.map((image, index) => (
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
                  <button
                    type="button"
                    aria-label={websiteCopy.product.zoomImage(index + 1)}
                    onClick={() => setZoom(index)}
                    className="content-over-media color-scheme color-scheme--scheme-4 group website-showcase-image website-gallery-image-button"
                  >
                    <WebsiteImage
                      asset={image.asset}
                      alt={image.alt}
                      sizes={`(max-width: 699px) 100vw, ${image.columnSpan === 8 ? 840 : image.columnSpan === 4 ? 420 : 315}px`}
                      className="zoom-image group-hover:zoom"
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <ImageLightbox
        images={gallery.images}
        index={zoom}
        onIndexChange={setZoom}
        label={gallery.title || websiteCopy.product.chooseImage}
      />
    </section>
  );
}
