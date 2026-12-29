"use client";

import { useId } from "react";
import type { CatalogProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { useScrollCarousel } from "../hooks/useScrollCarousel";
import { ProductCard } from "./ProductGrid";
import { WebsiteIcon } from "./WebsiteIcon";

export function ProductCarouselTrack({
  products,
  label,
}: {
  products: CatalogProduct[];
  label: string;
}) {
  const id = useId();
  const { ref, edges, scroll, dragHandlers } = useScrollCarousel<HTMLElement>(products.length);
  return (
    <div className="website-product-carousel">
      <section
        ref={ref}
        id={id}
        className="product-list website-product-list product-list--carousel website-product-carousel-track"
        aria-label={label}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to focus and scroll this overflow region.
        tabIndex={0}
        {...dragHandlers}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            scroll(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        {products.map((product) => (
          <ProductCard
            key={product.slug}
            product={product}
            sizes="(max-width: 699px) 74vw, (max-width: 999px) 38vw, 25vw"
          />
        ))}
      </section>
      {([-1, 1] as const).map((direction) => (
        <button
          key={direction}
          type="button"
          className={`website-product-carousel-arrow circle-button circle-button--lg ${direction < 0 ? "is-previous" : "is-next"}`}
          aria-label={
            direction < 0 ? websiteCopy.product.previousProducts : websiteCopy.product.nextProducts
          }
          aria-controls={id}
          disabled={direction < 0 ? !edges.previous : !edges.next}
          onClick={() => scroll(direction)}
        >
          <WebsiteIcon name={direction < 0 ? "previous" : "next"} width={16} />
        </button>
      ))}
    </div>
  );
}

export function ProductCarousel({
  products,
  title,
}: {
  products: CatalogProduct[];
  title: string;
}) {
  return (
    <section className="shopify-section shopify-section--related-products website-related-products">
      <div className="section-spacing color-scheme color-scheme--scheme-1 bordered-section">
        <div className="container">
          <div className="section-stack">
            <h2 className="h2 text-center">{title}</h2>
            <ProductCarouselTrack products={products} label={title} />
          </div>
        </div>
      </div>
    </section>
  );
}
