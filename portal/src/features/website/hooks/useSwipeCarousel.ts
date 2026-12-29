"use client";

import { type PointerEvent, useRef, useState } from "react";

export function useSwipeCarousel(count: number) {
  const [selected, select] = useState(0);
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);

  function move(step: number) {
    select((current) => (current + step + count) % count);
  }

  const swipeHandlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      // Preserve native clicks and focus on controls nested in a carousel.
      if (
        event.target instanceof Element &&
        event.target.closest("a, button, input, textarea, select")
      )
        return;
      origin.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const start = origin.current;
      if (!start || start.id !== event.pointerId) return;
      origin.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId))
        event.currentTarget.releasePointerCapture(event.pointerId);

      const x = event.clientX - start.x;
      const y = event.clientY - start.y;
      // Ignore taps, small movements and gestures intended to scroll the page.
      if (Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y) * 1.25) move(x < 0 ? 1 : -1);
    },
    onPointerCancel() {
      origin.current = null;
    },
    onLostPointerCapture() {
      origin.current = null;
    },
  };

  return { selected, select, previous: () => move(-1), next: () => move(1), swipeHandlers };
}
