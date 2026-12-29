"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import { websiteCopy } from "../data/copy";
import { heroSlides } from "../data/home";
import { useSwipeCarousel } from "../hooks/useSwipeCarousel";
import { WebsiteImage } from "./WebsiteImage";

export function HeroSlideshow() {
  const { selected, select, swipeHandlers } = useSwipeCarousel(heroSlides.length);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => select((value) => (value + 1) % heroSlides.length),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [paused, select]);

  return (
    <section
      id="shopify-section-template--31224625594751__slideshow"
      className="shopify-section shopify-section--slideshow"
      aria-label={websiteCopy.home.featuredCollections}
    >
      <section
        className="slideshow website-slideshow"
        allow-transparent-header=""
        aria-label={websiteCopy.home.slideshow}
        {...swipeHandlers}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
        }}
      >
        {heroSlides.map((slide, index) => (
          <div
            key={slide.title}
            className={`slideshow__slide${selected === index ? " is-selected" : ""}`}
            aria-hidden={selected !== index}
            inert={selected !== index}
          >
            <div className="content-over-media content-over-media--lg website-hero-media">
              <picture>
                <WebsiteImage
                  asset={slide.image}
                  alt={slide.alt}
                  sizes="100vw"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  style={{ objectPosition: slide.position }}
                  draggable={false}
                />
              </picture>
              <div className="slideshow__slide-content place-self-center text-center sm:place-self-end sm:text-end website-hero-content">
                <div className="prose">
                  {slide.eyebrow ? <p className="h6">{slide.eyebrow}</p> : null}
                  <p className="h1">{slide.title}</p>
                  <div className="button-group justify-center sm:justify-end">
                    <Link prefetch={false} href={slide.href} className="button website-hero-button">
                      {slide.action}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
        <fieldset
          className="page-dots page-dots--autoplay website-hero-dots"
          aria-label={websiteCopy.home.chooseSlide}
        >
          {heroSlides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              className="tap-area"
              aria-label={websiteCopy.home.slideLabel(index + 1, slide.title)}
              aria-current={selected === index}
              onClick={() => select(index)}
              style={
                {
                  "--slideshow-progress-play-state": paused ? "paused" : "running",
                } as CSSProperties
              }
            >
              <svg
                className="circular-progress"
                height="8"
                width="8"
                viewBox="0 0 8 8"
                aria-hidden="true"
              >
                <circle
                  cx="4"
                  cy="4"
                  r="3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  opacity="0.4"
                />
                <circle
                  key={`${selected}-${slide.title}`}
                  cx="4"
                  cy="4"
                  r="3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeDasharray="18.85"
                />
              </svg>
            </button>
          ))}
        </fieldset>
      </section>
    </section>
  );
}
