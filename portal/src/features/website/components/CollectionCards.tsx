"use client";

import Link from "next/link";
import { useRef } from "react";
import { websiteCopy } from "../data/copy";
import { collectionCards } from "../data/home";
import { WebsiteIcon } from "./WebsiteIcon";
import { WebsiteImage } from "./WebsiteImage";

function Cards() {
  return collectionCards.map((card) => (
    <Link
      prefetch={false}
      key={card.title}
      href={card.href}
      className="collection-card shrink-0 snap-center group"
    >
      <div className="content-over-media content-over-media--lg">
        <WebsiteImage
          asset={card.image}
          alt={card.title}
          sizes="(max-width: 699px) 100vw, (max-width: 1149px) 62vw, 33vw"
          className="zoom-image group-hover:zoom"
          draggable={false}
        />
        <div
          className={`collection-card__content color-scheme color-scheme--${card.scheme} prose prose--tight place-self-end-center text-center`}
        >
          <span className="button">{card.title}</span>
        </div>
      </div>
    </Link>
  ));
}

export function CollectionCards() {
  const carouselRef = useRef<HTMLDivElement>(null);
  function scroll(direction: number) {
    const carousel = carouselRef.current;
    if (!carousel) return;
    const firstCard = carousel.firstElementChild;
    carousel.scrollBy({
      left: direction * ((firstCard?.getBoundingClientRect().width ?? carousel.clientWidth) + 24),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <section
      id="shopify-section-template--31224625594751__collection-list"
      className="shopify-section shopify-section--collection-list"
    >
      <div
        className="section-spacing section-spacing--tight color-scheme color-scheme--scheme-1 color-scheme--bg-609ecfcfee2f667ac6c12366fc6ece56 bordered-section"
        data-phone-layout="stack"
      >
        <div className="container">
          <div className="section-stack">
            <div className="collection-list wrap lg-max:hidden">
              <Cards />
            </div>
            <div className="floating-controls-container floating-controls-container--inside floating-controls-container--on-hover lg:hidden">
              <div className="floating-controls-container__control">
                <button
                  type="button"
                  className="prev-next-button prev-next-button--prev circle-button circle-button--lg"
                  aria-label={websiteCopy.home.previousCollection}
                  onClick={() => scroll(-1)}
                >
                  <WebsiteIcon name="previous" width={16} />
                </button>
              </div>
              <div
                ref={carouselRef}
                className="collection-list scroll-area bleed lg:unbleed website-collection-carousel"
              >
                <Cards />
              </div>
              <div className="floating-controls-container__control">
                <button
                  type="button"
                  className="prev-next-button prev-next-button--next circle-button circle-button--lg"
                  aria-label={websiteCopy.home.nextCollection}
                  onClick={() => scroll(1)}
                >
                  <WebsiteIcon name="next" width={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
