"use client";

import { websiteCopy } from "../data/copy";
import { testimonials } from "../data/home";
import { useSwipeCarousel } from "../hooks/useSwipeCarousel";

export function Testimonials() {
  const { selected, select, swipeHandlers } = useSwipeCarousel(testimonials.length);
  return (
    <section
      id="shopify-section-template--31224625594751__testimonials_PbKmPJ"
      className="shopify-section shopify-section--testimonials"
      aria-label={websiteCopy.home.testimonials}
    >
      <div className="section-spacing color-scheme color-scheme--scheme-1 color-scheme--bg-609ecfcfee2f667ac6c12366fc6ece56 bordered-section">
        <div className="container">
          <div className="section-stack">
            <div className="testimonial-list">
              <div
                className="testimonial-carousel website-fade-carousel"
                aria-live="polite"
                {...swipeHandlers}
              >
                {testimonials.map((testimonial, index) => (
                  <div
                    key={testimonial.author}
                    className={`testimonial-item text-center${selected === index ? " is-selected" : ""}`}
                    aria-hidden={selected !== index}
                    inert={selected !== index}
                  >
                    <div className="prose">
                      <p>{testimonial.quote}</p>
                      <p>{testimonial.author}</p>
                    </div>
                  </div>
                ))}
              </div>
              <fieldset className="page-dots" aria-label={websiteCopy.home.chooseTestimonial}>
                {testimonials.map((testimonial, index) => (
                  <button
                    key={testimonial.author}
                    type="button"
                    className="tap-area"
                    aria-label={websiteCopy.home.testimonialLabel(index + 1)}
                    aria-current={selected === index}
                    onClick={() => select(index)}
                  />
                ))}
              </fieldset>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
