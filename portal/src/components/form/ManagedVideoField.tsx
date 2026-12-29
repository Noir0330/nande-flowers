"use client";

import { FileVideo2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { files } from "@/api/generated/contracts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type ManagedVideoFieldLabels = {
  choose: string;
  replace: string;
  help?: string;
  invalid: string;
  tooLarge: string;
};

type ManagedVideoFieldProps = {
  id?: string;
  label: string;
  labels: ManagedVideoFieldLabels;
  initialVideo: string | null;
  file: File | null;
  poster?: string | undefined;
  disabled?: boolean;
  className?: string;
  onChange: (file: File) => void;
};

/** Reusable MP4 selector and preview. Uploading is handled by the caller's media API. */
export function ManagedVideoField({
  id,
  label,
  labels,
  initialVideo,
  file,
  poster,
  disabled = false,
  className,
  onChange,
}: ManagedVideoFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const source = preview ?? initialVideo;

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectVideo = (selected: File) => {
    if (!(files.ALLOWED_VIDEO_UPLOAD_TYPES as readonly string[]).includes(selected.type)) {
      toast.error(labels.invalid);
      return;
    }
    if (selected.size > files.MAX_VIDEO_UPLOAD_BYTES) {
      toast.error(labels.tooLarge);
      return;
    }
    onChange(selected);
  };

  return (
    <div className={className ?? "space-y-2"}>
      <Label htmlFor={inputId}>{label}</Label>
      <div className="overflow-hidden rounded-xl bg-muted">
        {source ? (
          <video
            className="aspect-video w-full object-cover"
            controls
            muted
            poster={poster}
            src={source}
          />
        ) : (
          <div className="flex aspect-video items-center justify-center text-muted-foreground">
            <FileVideo2 aria-hidden="true" className="size-9" />
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="video/mp4"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (selected) selectVideo(selected);
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <FileVideo2 aria-hidden="true" />
        {source ? labels.replace : labels.choose}
      </Button>
      {labels.help ? (
        <p className="text-xs leading-5 text-muted-foreground">{labels.help}</p>
      ) : null}
    </div>
  );
}
