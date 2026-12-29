"use client";

import { Check, Crop, RectangleHorizontal, RectangleVertical, RotateCcw, Scan } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { type PercentCrop, type PixelCrop, ReactCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { imageCropOutput, initialImageCrop } from "./imageCrop";

type ImageCropperLabels = {
  title: string;
  description: string;
  cropArea: string;
  orientation: string;
  original: string;
  free: string;
  landscape: string;
  portrait: string;
  instructions: string;
  resizeHandles: Record<"nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w", string>;
  reset: string;
  cancel: string;
  apply: string;
  applying: string;
  error: string;
};

type ImageCropperDialogProps = {
  open: boolean;
  image: string | null;
  sourceName: string;
  aspect: number;
  outputWidth: number;
  outputHeight: number;
  allowOrientationChange?: boolean;
  labels: ImageCropperLabels;
  onOpenChange: (open: boolean) => void;
  onApply: (file: File) => void;
  onError: (message: string) => void;
};

type CropMode = "original" | "free" | "landscape" | "portrait";

function imageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the selected image"));
    image.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not create the cropped image"));
      },
      "image/webp",
      0.9,
    );
  });
}

async function croppedImageFile(
  imageUrl: string,
  sourceName: string,
  crop: PixelCrop,
  width: number,
  height: number,
): Promise<File> {
  const image = await imageFromUrl(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the image crop");

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);

  const blob = await canvasBlob(canvas);
  // Browsers that cannot encode WebP return PNG instead.
  const extensions: Record<string, string> = {
    "image/webp": "webp",
    "image/png": "png",
    "image/jpeg": "jpg",
  };
  const extension = extensions[blob.type];
  if (!extension) throw new Error("Unsupported cropped image format");
  const baseName = sourceName.replace(/\.[^.]+$/, "") || "service-image";
  return new File([blob], `${baseName}-cropped.${extension}`, {
    type: blob.type,
    lastModified: Date.now(),
  });
}

export function ImageCropperDialog({
  open,
  image,
  sourceName,
  aspect,
  outputWidth,
  outputHeight,
  allowOrientationChange = true,
  labels,
  onOpenChange,
  onApply,
  onError,
}: ImageCropperDialogProps) {
  const orientationId = useId();
  const defaultOrientation = aspect < 1 ? "portrait" : "landscape";
  const canChangeOrientation = allowOrientationChange && aspect !== 1;
  const defaultMode = canChangeOrientation ? "original" : defaultOrientation;
  const [orientation, setOrientation] = useState<CropMode>(defaultMode);
  const [selection, setSelection] = useState<{
    source: string;
    width: number;
    height: number;
    crop: PercentCrop;
  } | null>(null);
  const currentSelection = selection?.source === image ? selection : null;
  const fixedSize =
    !canChangeOrientation || orientation === "landscape" || orientation === "portrait";
  const swapped = fixedSize && canChangeOrientation && orientation !== defaultOrientation;
  const presetAspect = swapped ? 1 / aspect : aspect;
  const cropAspect = fixedSize ? presetAspect : undefined;
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!image) return;
    setOrientation(defaultMode);
  }, [image, defaultMode]);

  const selectMode = (mode: CropMode) => {
    setOrientation(mode);
    if (!currentSelection || mode === "free") return;
    const nextAspect =
      mode === "original" ? undefined : mode === defaultOrientation ? aspect : 1 / aspect;
    setSelection({
      ...currentSelection,
      crop: initialImageCrop(currentSelection.width, currentSelection.height, nextAspect),
    });
  };

  const apply = async () => {
    if (!image || !currentSelection || processing) return;
    if (currentSelection.crop.width <= 0 || currentSelection.crop.height <= 0) return;
    try {
      setProcessing(true);
      const output = imageCropOutput(
        currentSelection.crop,
        currentSelection.width,
        currentSelection.height,
        swapped ? outputHeight : outputWidth,
        swapped ? outputWidth : outputHeight,
        fixedSize,
      );
      const file = await croppedImageFile(
        image,
        sourceName,
        output.pixels,
        output.width,
        output.height,
      );
      onApply(file);
      onOpenChange(false);
    } catch {
      onError(labels.error);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!processing) onOpenChange(nextOpen);
      }}
      title={labels.title}
      description={labels.description}
      closeLabel={labels.cancel}
      className="sm:max-w-4xl data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100"
      bodyClassName="overflow-x-hidden"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={processing}
            onClick={() => onOpenChange(false)}
          >
            {labels.cancel}
          </Button>
          <Button
            type="button"
            disabled={
              !currentSelection ||
              currentSelection.crop.width <= 0 ||
              currentSelection.crop.height <= 0 ||
              processing
            }
            onClick={() => void apply()}
          >
            {processing ? labels.applying : labels.apply}
          </Button>
        </div>
      }
    >
      {canChangeOrientation ? (
        <fieldset className="space-y-3 px-5 py-4" disabled={processing}>
          <legend className="sr-only">{labels.orientation}</legend>
          <p className="text-sm font-medium" aria-hidden="true">
            {labels.orientation}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {(["original", "free", "landscape", "portrait"] as const).map((value) => {
              const Icon =
                value === "original"
                  ? Scan
                  : value === "free"
                    ? Crop
                    : value === "landscape"
                      ? RectangleHorizontal
                      : RectangleVertical;
              return (
                <label key={value} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name={orientationId}
                    value={value}
                    checked={orientation === value}
                    className="peer sr-only"
                    onChange={() => selectMode(value)}
                  />
                  <span className="relative flex flex-col items-center gap-2 rounded-xl border border-border bg-background px-2 py-3 text-xs font-medium transition peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:text-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:opacity-50 sm:flex-row sm:gap-3 sm:px-4 sm:text-sm">
                    <Icon className="size-6" aria-hidden="true" />
                    {labels[value]}
                    <span className="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full border border-current sm:static sm:ml-auto">
                      {orientation === value ? (
                        <Check className="size-3" aria-hidden="true" />
                      ) : null}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      <div className="bg-[#160f11] p-5 sm:p-6">
        <div className="flex min-h-[clamp(180px,40dvh,420px)] items-center justify-center">
          {image ? (
            <ReactCrop
              className="[--rc-focus-color:var(--primary)] [&_.ReactCrop__drag-handle]:rounded-full [&_.ReactCrop__drag-handle]:border-2 [&_.ReactCrop__drag-handle]:border-white [&_.ReactCrop__drag-handle]:bg-primary"
              crop={currentSelection?.crop}
              aspect={cropAspect}
              disabled={processing}
              keepSelection
              ruleOfThirds
              minWidth={16}
              minHeight={16}
              style={{ maxHeight: "clamp(180px,40dvh,420px)" }}
              ariaLabels={{
                cropArea: labels.cropArea,
                nwDragHandle: labels.resizeHandles.nw,
                nDragHandle: labels.resizeHandles.n,
                neDragHandle: labels.resizeHandles.ne,
                eDragHandle: labels.resizeHandles.e,
                seDragHandle: labels.resizeHandles.se,
                sDragHandle: labels.resizeHandles.s,
                swDragHandle: labels.resizeHandles.sw,
                wDragHandle: labels.resizeHandles.w,
              }}
              onChange={(_, percentCrop) => {
                setSelection((current) =>
                  current?.source === image ? { ...current, crop: percentCrop } : current,
                );
                if (canChangeOrientation && orientation === "original") setOrientation("free");
              }}
            >
              {/* biome-ignore lint/performance/noImgElement: crop selection uses the source image's natural dimensions. */}
              <img
                src={image}
                alt=""
                draggable={false}
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  setSelection((current) =>
                    current?.source === image
                      ? current
                      : {
                          source: image,
                          width: naturalWidth,
                          height: naturalHeight,
                          crop: initialImageCrop(naturalWidth, naturalHeight, cropAspect),
                        },
                  );
                }}
                onError={() => onError(labels.error)}
              />
            </ReactCrop>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="max-w-lg text-sm leading-6 text-muted-foreground">{labels.instructions}</p>
        <Button
          type="button"
          variant="outline"
          disabled={processing}
          onClick={() => selectMode(defaultMode)}
        >
          <RotateCcw aria-hidden="true" />
          {labels.reset}
        </Button>
      </div>
    </ResponsiveDialog>
  );
}

export type { ImageCropperLabels };
