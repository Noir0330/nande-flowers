"use client";

import { websiteCopy } from "../data/copy";
import { announcements } from "../data/home";
import { useSwipeCarousel } from "../hooks/useSwipeCarousel";
import { WebsiteIcon } from "./WebsiteIcon";

export function AnnouncementBar() {
  const { selected, previous, next, swipeHandlers } = useSwipeCarousel(announcements.length);
  return (
    <aside
      id="shopify-section-sections--31224625135999__announcement-bar"
      className="shopify-section shopify-section-group-header-group shopify-section--announcement-bar"
      aria-label={websiteCopy.announcement.label}
    >
      <div className="announcement-bar color-scheme color-scheme--scheme-3">
        <button
          type="button"
          className="tap-area"
          aria-label={websiteCopy.announcement.previous}
          onClick={previous}
        >
          <WebsiteIcon name="previous" width={12} />
        </button>
        <div
          className="announcement-bar__carousel website-fade-carousel"
          aria-live="polite"
          {...swipeHandlers}
        >
          {announcements.map((announcement, index) => (
            <p
              key={announcement.id}
              className={`prose heading${selected === index ? " is-selected" : ""}`}
              aria-hidden={selected !== index}
              inert={selected !== index}
            >
              <strong>{announcement.title}</strong> {announcement.text}
            </p>
          ))}
        </div>
        <button
          type="button"
          className="tap-area"
          aria-label={websiteCopy.announcement.next}
          onClick={next}
        >
          <WebsiteIcon name="next" width={12} />
        </button>
      </div>
    </aside>
  );
}
