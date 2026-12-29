"use client";

import { type ComponentProps, useEffect, useRef } from "react";
import assets from "../data/assets.json";
import type { WebsiteImageAsset } from "../data/home";

type WebsiteImageProps = Omit<ComponentProps<"img">, "src" | "srcSet" | "width" | "height"> & {
  asset: WebsiteImageAsset;
  alt: string;
};

function showFallback(image: HTMLImageElement, asset: WebsiteImageAsset) {
  if (image.dataset.fallbackApplied) return;
  image.dataset.fallbackApplied = "true";
  image.style.aspectRatio = `${asset.width} / ${asset.height}`;
  image.style.objectFit = "cover";
  image.srcset = "";
  image.src = assets.flowers.src;
}

/** Keep the source image proportions and responsive sizes without changing its rendering. */
export function WebsiteImage({
  asset,
  alt,
  loading = "lazy",
  onError,
  ...props
}: WebsiteImageProps) {
  const imageRef = useRef<HTMLImageElement>(null);

  // An eager image can fail before React attaches its error handler.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && !image.naturalWidth) showFallback(image, asset);
  }, [asset]);

  return (
    // biome-ignore lint/performance/noImgElement: Preserve the downloaded theme's explicit srcSet and image sizing during migration.
    <img
      ref={imageRef}
      {...asset}
      alt={alt}
      loading={loading}
      {...props}
      onError={(event) => {
        onError?.(event);
        showFallback(event.currentTarget, asset);
      }}
    />
  );
}
