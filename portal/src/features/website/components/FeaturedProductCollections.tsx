"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { getCollection, getProduct } from "../data/catalog";
import { websiteCopy } from "../data/copy";
import { ProductCarouselTrack } from "./ProductCarousel";

const groups = [
  { slug: "signature-collection", label: websiteCopy.product.featuredBouquets },
  { slug: "flower-baskets", label: websiteCopy.product.featuredBaskets },
].flatMap(({ slug, label }) => {
  const collection = getCollection(slug);
  return collection
    ? [
        {
          ...collection,
          label,
          items: collection.products
            .flatMap((id) => {
              const product = getProduct(id);
              return product ? [product] : [];
            })
            .slice(0, 10),
        },
      ]
    : [];
});

export function FeaturedProductCollections() {
  const [selected, select] = useState(0);
  const id = useId();
  return (
    <section className="shopify-section shopify-section--featured-collections website-featured-products">
      <div className="section-spacing color-scheme color-scheme--scheme-1 bordered-section">
        <div className="container">
          <div className="section-stack">
            <div
              className="featured-collections-navigation website-product-tabs"
              role="tablist"
              aria-label={websiteCopy.collections.title}
            >
              {groups.map((group, index) => (
                <button
                  key={group.slug}
                  type="button"
                  role="tab"
                  className="h2"
                  id={`${id}-tab-${index}`}
                  aria-controls={`${id}-panel-${index}`}
                  aria-selected={selected === index}
                  aria-current={selected === index}
                  tabIndex={selected === index ? 0 : -1}
                  onClick={() => select(index)}
                  onKeyDown={(event) => {
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? groups.length - 1
                          : event.key === "ArrowRight"
                            ? (index + 1) % groups.length
                            : event.key === "ArrowLeft"
                              ? (index - 1 + groups.length) % groups.length
                              : null;
                    if (next === null) return;
                    event.preventDefault();
                    select(next);
                    document.getElementById(`${id}-tab-${next}`)?.focus();
                  }}
                >
                  {group.label}
                </button>
              ))}
            </div>
            {groups.map((group, index) => (
              <div
                key={group.slug}
                id={`${id}-panel-${index}`}
                role="tabpanel"
                aria-labelledby={`${id}-tab-${index}`}
                hidden={selected !== index}
                className="website-product-tab-panel v-stack gap-8"
              >
                <ProductCarouselTrack products={group.items} label={group.title} />
                <div className="text-center">
                  <Link
                    prefetch={false}
                    href={`/collections/${group.slug}`}
                    className="button button--outline"
                  >
                    {websiteCopy.product.viewAll}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
