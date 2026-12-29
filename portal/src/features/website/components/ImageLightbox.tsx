"use client";

import { Dialog } from "radix-ui";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { websiteCopy } from "../data/copy";
import type { WebsiteImageAsset } from "../data/home";
import { WebsiteIcon } from "./WebsiteIcon";
import { WebsiteImage } from "./WebsiteImage";

type LightboxImage = { asset: WebsiteImageAsset; alt: string };
type Point = { x: number; y: number };
const distance = (points: Point[]) =>
  Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);

/** Reference-style full-screen photography, with Radix focus trapping and scroll locking. */
export function ImageLightbox({
  images,
  index,
  onIndexChange,
  label,
}: {
  images: LightboxImage[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
  label: string;
}) {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const imageRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const points = useRef(new Map<number, Point>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const gesture = useRef<{
    x: number;
    y: number;
    pan: Point;
    dragged: boolean;
    multi: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const image = index === null ? null : (images[index] ?? null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: The selected index is the reset key for zoom and pointer state.
  useEffect(() => {
    // Reset the view when navigating or reopening, including after a pinch gesture.
    setScale(1);
    setPan({ x: 0, y: 0 });
    points.current.clear();
    pinch.current = null;
    gesture.current = null;
  }, [index]);

  function move(step: number) {
    if (index !== null && images.length > 1)
      onIndexChange((index + step + images.length) % images.length);
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false;
    if (
      event.button !== 0 ||
      (event.target instanceof Element && event.target.closest(".website-lightbox-control"))
    )
      return;
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (points.current.size === 1)
      gesture.current = { x: event.clientX, y: event.clientY, pan, dragged: false, multi: false };
    if (points.current.size === 2) {
      pinch.current = { distance: distance([...points.current.values()]), scale };
      if (gesture.current) gesture.current.multi = true;
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.has(event.pointerId)) return;
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && points.current.size === 2) {
      event.preventDefault();
      if (imageRef.current) imageRef.current.style.transition = "none";
      setScale(
        Math.max(
          1,
          Math.min(
            3,
            (pinch.current.scale * distance([...points.current.values()])) /
              Math.max(1, pinch.current.distance),
          ),
        ),
      );
      return;
    }
    const start = gesture.current;
    if (!start || start.multi) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) < 6) return;
    start.dragged = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (scale > 1) {
      if (imageRef.current) imageRef.current.style.transition = "none";
      const xLimit = Math.max(0, ((imageRef.current?.offsetWidth ?? 0) * scale - innerWidth) / 2);
      const yLimit = Math.max(0, ((imageRef.current?.offsetHeight ?? 0) * scale - innerHeight) / 2);
      setPan({
        x: Math.max(-xLimit, Math.min(xLimit, start.pan.x + dx)),
        y: Math.max(-yLimit, Math.min(yLimit, start.pan.y + dy)),
      });
    }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    points.current.delete(event.pointerId);
    pinch.current = null;
    if (imageRef.current) imageRef.current.style.transition = "";
    if (!start) return;
    suppressClick.current = start.dragged || start.multi;
    if (points.current.size === 0) gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (start.multi) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (scale <= 1 && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25)
      move(dx < 0 ? 1 : -1);
    else if (!start.dragged && event.target === event.currentTarget) onIndexChange(null);
  }

  return (
    <Dialog.Root
      open={image !== null}
      onOpenChange={(open) => {
        if (!open) onIndexChange(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="website-lightbox-backdrop" />
        <Dialog.Content
          className="website-lightbox"
          onOpenAutoFocus={(event) => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            closeRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus.current?.focus({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              move(event.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={() => {
            points.current.clear();
            gesture.current = null;
            pinch.current = null;
          }}
          onClickCapture={(event) => {
            if (!suppressClick.current) return;
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }}
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {websiteCopy.product.lightboxInstructions}
          </Dialog.Description>
          {image ? (
            <button
              ref={imageRef}
              key={image.asset.src}
              type="button"
              className={`website-lightbox-image${scale > 1 ? " is-zoomed" : ""}`}
              aria-label={scale > 1 ? websiteCopy.product.zoomOut : websiteCopy.product.zoomIn}
              onClick={() => {
                setScale(scale > 1 ? 1 : 2);
                setPan({ x: 0, y: 0 });
              }}
              style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})` }}
            >
              <WebsiteImage
                asset={image.asset}
                alt={image.alt}
                loading="eager"
                sizes="100vw"
                draggable={false}
              />
            </button>
          ) : null}
          <span className="sr-only" aria-live="polite">
            {index === null ? "" : `${index + 1} / ${images.length}`}
          </span>
          <div className="website-lightbox-controls">
            <button
              type="button"
              className="website-lightbox-control"
              aria-label={websiteCopy.product.previousImage}
              disabled={images.length < 2}
              onClick={() => move(-1)}
            >
              <WebsiteIcon name="previous" width={16} />
            </button>
            <Dialog.Close asChild>
              <button
                ref={closeRef}
                type="button"
                className="website-lightbox-control website-lightbox-close"
                aria-label={websiteCopy.common.close}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="m4 4 16 16M4 20 20 4" stroke="currentColor" strokeWidth="1" />
                </svg>
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="website-lightbox-control"
              aria-label={websiteCopy.product.nextImage}
              disabled={images.length < 2}
              onClick={() => move(1)}
            >
              <WebsiteIcon name="next" width={16} />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
