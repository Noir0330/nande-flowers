"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";

/** Native touch scrolling, mouse dragging and arrow controls share one scroll position. */
export function useScrollCarousel<T extends HTMLElement = HTMLDivElement>(itemCount: number) {
  const ref = useRef<T>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    dragged: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const track = ref.current;
    if (!track || !itemCount) return;
    function update() {
      if (!track) return;
      const previous = track.scrollLeft > 2;
      const next = track.scrollLeft + track.clientWidth < track.scrollWidth - 2;
      setEdges((current) =>
        current.previous === previous && current.next === next ? current : { previous, next },
      );
    }
    const observer = new ResizeObserver(update);
    observer.observe(track);
    track.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", update);
    };
  }, [itemCount]);

  function finish(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    if (start.dragged) {
      suppressClick.current = true;
      event.currentTarget.style.scrollSnapType = "";
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return {
    ref,
    edges,
    scroll(direction: number) {
      const track = ref.current;
      if (!track) return;
      track.scrollBy({
        left:
          direction *
          (track.clientWidth + Number.parseFloat(getComputedStyle(track).columnGap || "0")),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    },
    dragHandlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        suppressClick.current = false;
        if (event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
        if (
          event.target instanceof Element &&
          event.target.closest("button, input, select, textarea")
        )
          return;
        if (event.currentTarget.scrollWidth <= event.currentTarget.clientWidth) return;
        gesture.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          left: event.currentTarget.scrollLeft,
          dragged: false,
        };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const start = gesture.current;
        if (!start || start.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        if (
          !start.dragged &&
          (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - start.y))
        )
          return;
        if (!start.dragged) {
          start.dragged = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.style.scrollSnapType = "none";
        }
        event.preventDefault();
        event.currentTarget.scrollLeft = start.left - dx;
      },
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
      onClickCapture(event: React.MouseEvent<HTMLElement>) {
        if (!suppressClick.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      },
    },
  };
}
