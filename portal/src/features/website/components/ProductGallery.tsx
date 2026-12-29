"use client";

import { useEffect, useId, useState } from "react";
import type { CatalogProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { useScrollCarousel } from "../hooks/useScrollCarousel";
import { ImageLightbox } from "./ImageLightbox";
import { WebsiteImage } from "./WebsiteImage";

export function ProductGallery({ product }: { product: CatalogProduct }) {
  const [selected, select] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const id = useId();
  const { ref, dragHandlers } = useScrollCarousel<HTMLElement>(product.images.length);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    function updateHeight() {
      if (!track) return;
      const image = product.images[selected];
      track.style.height = window.matchMedia("(min-width: 1000px)").matches
        ? ""
        : `${(track.clientWidth * image.height) / image.width}px`;
    }
    const observer = new ResizeObserver(updateHeight);
    observer.observe(track);
    updateHeight();
    return () => observer.disconnect();
  }, [ref, selected, product.images]);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const media = window.matchMedia("(min-width: 1000px)");
    let frame = 0;
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!track) return;
        const items = [...track.children];
        const target = media.matches
          ? Math.min(innerHeight * 0.4, 320)
          : track.getBoundingClientRect().left;
        let nearest = 0;
        let distance = Number.POSITIVE_INFINITY;
        items.forEach((item, index) => {
          const box = item.getBoundingClientRect();
          const delta = media.matches
            ? Math.max(box.top - target, target - box.bottom, 0)
            : Math.abs(box.left - target);
          if (delta < distance) {
            distance = delta;
            nearest = index;
          }
        });
        select(nearest);
      });
    }
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref]);

  function goTo(index: number) {
    const track = ref.current;
    const image = track?.children[index] as HTMLElement | undefined;
    if (!track || !image) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";
    select(index);
    if (window.matchMedia("(min-width: 1000px)").matches)
      image.scrollIntoView({ behavior, block: "start" });
    else track.scrollTo({ left: image.offsetLeft - track.offsetLeft, behavior });
  }

  return (
    <div className="product-gallery website-product-gallery">
      <div className="product-gallery__image-list">
        <section
          ref={ref}
          id={id}
          className="product-gallery__carousel website-product-media-track"
          aria-label={websiteCopy.product.galleryLabel(product.title)}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need access to the horizontal image scroller.
          tabIndex={0}
          {...dragHandlers}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              goTo(
                Math.max(
                  0,
                  Math.min(
                    product.images.length - 1,
                    selected + (event.key === "ArrowLeft" ? -1 : 1),
                  ),
                ),
              );
            }
          }}
        >
          {product.images.map((image, index) => (
            <div
              key={image.src}
              className="product-gallery__media snap-center"
              id={`${id}-image-${index}`}
            >
              <button
                type="button"
                className="website-product-image-button"
                aria-label={websiteCopy.product.zoomImage(index + 1)}
                onClick={() => setZoom(index)}
              >
                <WebsiteImage
                  asset={image}
                  alt={`${product.title} — ${websiteCopy.product.imageView(index + 1)}`}
                  sizes="(max-width: 999px) 100vw, 55vw"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  draggable={false}
                />
              </button>
            </div>
          ))}
        </section>
      </div>
      <div className="product-gallery__thumbnail-list website-product-thumbnails">
        <fieldset
          className="product-gallery__thumbnail-scroller"
          aria-label={websiteCopy.product.chooseImage}
        >
          {product.images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              className="product-gallery__thumbnail"
              aria-current={selected === index}
              aria-controls={`${id}-image-${index}`}
              aria-label={websiteCopy.product.imageView(index + 1)}
              onClick={() => goTo(index)}
            >
              <WebsiteImage asset={image} alt="" sizes="56px" draggable={false} />
            </button>
          ))}
        </fieldset>
      </div>
      <fieldset
        className="page-dots website-product-image-dots"
        aria-label={websiteCopy.product.chooseImage}
      >
        {product.images.map((image, index) => (
          <button
            key={image.src}
            type="button"
            className="tap-area"
            aria-current={selected === index}
            aria-controls={id}
            aria-label={websiteCopy.product.imageView(index + 1)}
            onClick={() => goTo(index)}
          />
        ))}
      </fieldset>
      <ImageLightbox
        images={product.images.map((asset, index) => ({
          asset,
          alt: `${product.title} — ${websiteCopy.product.imageView(index + 1)}`,
        }))}
        index={zoom}
        onIndexChange={setZoom}
        label={websiteCopy.product.galleryLabel(product.title)}
      />
    </div>
  );
}
