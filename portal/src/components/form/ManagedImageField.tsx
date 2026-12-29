"use client";

import { Camera, Crop, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { files } from "@/api/generated/contracts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { ImageCropperDialog, type ImageCropperLabels } from "./ImageCropperDialog";

type ManagedImageFieldLabels = {
  choose: string;
  replace: string;
  remove?: string;
  adjust?: string;
  help?: string;
};

type ManagedImageFieldProps = {
  id?: string;
  label: string;
  labels: ManagedImageFieldLabels;
  initialImage: string | null;
  file: File | null;
  removed?: boolean;
  required?: boolean;
  disabled?: boolean;
  allowRemove?: boolean;
  cropEnabled?: boolean;
  allowOrientationChange?: boolean;
  imageObjectFit?: "cover" | "contain";
  layout?: "card" | "avatar";
  aspect: number;
  outputWidth: number;
  outputHeight: number;
  sourceName: string;
  placeholder?: ReactNode;
  className?: string;
  contentClassName?: string;
  frameClassName?: string;
  avatarClassName?: string;
  initialImageClassName?: string;
  onChange: (file: File | null, removed: boolean) => void;
};

const cropCopy = {
  mn: {
    title: "Зургийн харагдацыг тохируулах",
    description: "Хүрээний булан, ирмэгээс чирж тайрах хэсгийн хэмжээг тохируулна уу.",
    cropArea: "Зураг тайрах хэсэг",
    orientation: "Зургийн харьцаа",
    original: "Бүтнээр",
    free: "Чөлөөтэй",
    landscape: "Хөндлөн",
    portrait: "Босоо",
    instructions: "Булан, ирмэгээс нь чирж хэмжээг, дотор хэсгээс нь чирж байрлалыг тохируулна уу.",
    resizeHandles: {
      nw: "Зүүн дээд булан",
      n: "Дээд ирмэг",
      ne: "Баруун дээд булан",
      e: "Баруун ирмэг",
      se: "Баруун доод булан",
      s: "Доод ирмэг",
      sw: "Зүүн доод булан",
      w: "Зүүн ирмэг",
    },
    reset: "Анхны байрлал",
    cancel: "Болих",
    apply: "Энэ харагдацыг ашиглах",
    applying: "Боловсруулж байна…",
    error: "Зургийг тайрч боловсруулж чадсангүй.",
    adjust: "Crop дахин тохируулах",
    invalid: "JPEG, PNG эсвэл WebP зураг сонгоно уу.",
    tooLarge: "Зураг 10 MB-аас ихгүй байна.",
  },
  en: {
    title: "Adjust image framing",
    description: "Drag the corners or edges of the frame to select the image crop.",
    cropArea: "Image crop area",
    orientation: "Image framing",
    original: "Original",
    free: "Freeform",
    landscape: "Landscape",
    portrait: "Portrait",
    instructions: "Drag a corner or edge to resize the crop. Drag inside the frame to move it.",
    resizeHandles: {
      nw: "Top-left corner",
      n: "Top edge",
      ne: "Top-right corner",
      e: "Right edge",
      se: "Bottom-right corner",
      s: "Bottom edge",
      sw: "Bottom-left corner",
      w: "Left edge",
    },
    reset: "Reset position",
    cancel: "Cancel",
    apply: "Use this framing",
    applying: "Processing…",
    error: "Could not crop the image.",
    adjust: "Adjust crop",
    invalid: "Choose a JPEG, PNG, or WebP image.",
    tooLarge: "The image must be 10 MB or smaller.",
  },
  zh: {
    title: "调整图片画面",
    description: "拖动裁剪框的角或边缘，选择图片裁剪区域。",
    cropArea: "图片裁剪区域",
    orientation: "图片比例",
    original: "原图比例",
    free: "自由裁剪",
    landscape: "横向",
    portrait: "纵向",
    instructions: "拖动角或边缘调整裁剪大小，拖动框内区域移动裁剪框。",
    resizeHandles: {
      nw: "左上角",
      n: "上边缘",
      ne: "右上角",
      e: "右边缘",
      se: "右下角",
      s: "下边缘",
      sw: "左下角",
      w: "左边缘",
    },
    reset: "重置位置",
    cancel: "取消",
    apply: "使用此画面",
    applying: "处理中…",
    error: "无法裁剪图片。",
    adjust: "调整裁剪",
    invalid: "请选择 JPEG、PNG 或 WebP 图片。",
    tooLarge: "图片不得超过 10 MB。",
  },
} satisfies Record<
  "mn" | "en" | "zh",
  ImageCropperLabels & { adjust: string; invalid: string; tooLarge: string }
>;

export function ManagedImageField({
  id,
  label,
  labels,
  initialImage,
  file,
  removed = false,
  required = false,
  disabled = false,
  allowRemove = false,
  cropEnabled = true,
  allowOrientationChange = true,
  imageObjectFit = "cover",
  layout = "card",
  aspect,
  outputWidth,
  outputHeight,
  sourceName,
  placeholder,
  className,
  contentClassName,
  frameClassName,
  avatarClassName,
  initialImageClassName,
  onChange,
}: ManagedImageFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const { locale } = useLocale();
  const localizedCrop = cropCopy[locale];
  const [cropSource, setCropSource] = useState<{ url: string; name: string } | null>(null);
  const [selectedPreview, setSelectedPreview] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const preview = removed ? null : (selectedPreview ?? initialImage);
  const imageFitClass =
    imageObjectFit === "contain" ? "size-full object-contain p-3" : "size-full object-cover";

  useEffect(() => {
    if (file) return;
    setSelectedPreview(null);
  }, [file]);

  useEffect(() => {
    if (!selectedPreview?.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(selectedPreview);
  }, [selectedPreview]);

  useEffect(() => {
    if (!cropSource?.url.startsWith("blob:")) return;
    const sourceUrl = cropSource.url;
    return () => URL.revokeObjectURL(sourceUrl);
  }, [cropSource]);

  const selectImage = (selected: File) => {
    if (!(files.ALLOWED_UPLOAD_TYPES as readonly string[]).includes(selected.type)) {
      toast.error(localizedCrop.invalid);
      return;
    }
    if (selected.size > files.MAX_UPLOAD_BYTES) {
      toast.error(localizedCrop.tooLarge);
      return;
    }
    if (!cropEnabled) {
      setCropSource(null);
      setSelectedPreview(URL.createObjectURL(selected));
      onChange(selected, false);
      return;
    }
    setCropSource({ url: URL.createObjectURL(selected), name: selected.name });
    setCropOpen(true);
  };

  const openPickerOrCrop = () => {
    if (cropEnabled && file && cropSource) setCropOpen(true);
    else inputRef.current?.click();
  };

  const input = (
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      disabled={disabled}
      onChange={(event) => {
        const selected = event.target.files?.[0];
        if (selected) selectImage(selected);
        event.currentTarget.value = "";
      }}
    />
  );

  const cropper = (
    <ImageCropperDialog
      open={cropOpen}
      image={cropSource?.url ?? null}
      sourceName={cropSource?.name ?? sourceName}
      aspect={aspect}
      outputWidth={outputWidth}
      outputHeight={outputHeight}
      allowOrientationChange={allowOrientationChange}
      labels={localizedCrop}
      onOpenChange={setCropOpen}
      onApply={(croppedFile) => {
        setSelectedPreview(URL.createObjectURL(croppedFile));
        onChange(croppedFile, false);
      }}
      onError={(message) => toast.error(message)}
    />
  );

  const image = preview ? (
    // biome-ignore lint/performance/noImgElement: preview may be a browser blob or object-store URL.
    <img
      src={preview}
      alt=""
      className={file ? imageFitClass : (initialImageClassName ?? imageFitClass)}
    />
  ) : (
    (placeholder ?? (
      <span className="flex flex-col items-center gap-2 text-sm">
        <Camera aria-hidden="true" />
        {labels.choose}
      </span>
    ))
  );

  const removeButton =
    allowRemove && preview ? (
      <Button
        type="button"
        size={layout === "avatar" ? "sm" : "default"}
        variant="ghost"
        disabled={disabled}
        onClick={() => {
          setCropSource(null);
          setSelectedPreview(null);
          onChange(null, true);
        }}
      >
        <Trash2 aria-hidden="true" />
        {labels.remove}
      </Button>
    ) : null;

  if (layout === "avatar") {
    return (
      <div className={className}>
        {cropper}
        {input}
        <button
          type="button"
          disabled={disabled}
          aria-label={preview ? labels.replace : labels.choose}
          onClick={openPickerOrCrop}
          className={
            avatarClassName ??
            "flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary font-semibold text-primary-foreground outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          }
        >
          {image}
        </button>
        <div className="space-y-2">
          <Label htmlFor={inputId} required={required}>
            {label}
          </Label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <Camera aria-hidden="true" />
              {preview ? labels.replace : labels.choose}
            </Button>
            {cropEnabled && file && cropSource ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => setCropOpen(true)}
              >
                <Crop aria-hidden="true" />
                {labels.adjust ?? localizedCrop.adjust}
              </Button>
            ) : null}
            {removeButton}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      {cropper}
      {input}
      <Label htmlFor={inputId} required={required}>
        {label}
      </Label>
      <div className={`mx-auto w-full space-y-3 ${contentClassName ?? ""}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={openPickerOrCrop}
          className={
            frameClassName ??
            "group relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden rounded-xl border bg-muted/40 text-muted-foreground outline-none transition hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          }
        >
          {image}
          {preview ? (
            <span className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-2 rounded-lg bg-black/70 px-3 py-2 text-center text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              {file ? <Crop className="size-3.5" aria-hidden="true" /> : null}
              {file ? (labels.adjust ?? localizedCrop.adjust) : labels.replace}
            </span>
          ) : null}
        </button>
        {labels.help ? (
          <p className="text-center text-xs leading-5 text-muted-foreground">{labels.help}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {cropEnabled && file ? (
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <Camera aria-hidden="true" />
              {labels.replace}
            </Button>
          ) : null}
          {removeButton}
        </div>
      </div>
    </div>
  );
}
