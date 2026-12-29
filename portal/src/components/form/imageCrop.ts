import { centerCrop, convertToPixelCrop, makeAspectCrop, type PercentCrop } from "react-image-crop";

export function initialImageCrop(width: number, height: number, aspect?: number): PercentCrop {
  if (!aspect) return { unit: "%", x: 0, y: 0, width: 100, height: 100 };
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 100 }, aspect, width, height),
    width,
    height,
  );
}

export function imageCropOutput(
  crop: PercentCrop,
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  fixedSize: boolean,
) {
  const pixels = convertToPixelCrop(crop, sourceWidth, sourceHeight);
  const scale = Math.min(
    1,
    Math.max(outputWidth, outputHeight) / Math.max(pixels.width, pixels.height),
  );
  return {
    pixels,
    width: fixedSize ? outputWidth : Math.max(1, Math.round(pixels.width * scale)),
    height: fixedSize ? outputHeight : Math.max(1, Math.round(pixels.height * scale)),
  };
}
