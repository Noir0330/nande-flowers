"use client";

import { Paperclip, X } from "lucide-react";
import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type AttachmentContentType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export type PendingAttachment = {
  id: string;
  file: File;
  contentType: AttachmentContentType;
};

type ExistingAttachment = {
  id: string;
  fileName: string;
  size: number;
  href: string;
};

type AttachmentFieldProps = {
  id: string;
  label: string;
  files: PendingAttachment[];
  onFilesChange: Dispatch<SetStateAction<PendingAttachment[]>>;
  existingFiles?: ExistingAttachment[];
  disabled?: boolean;
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp,application/pdf";

export function AttachmentField({
  id,
  label,
  files,
  onFilesChange,
  existingFiles = [],
  disabled = false,
}: AttachmentFieldProps) {
  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    const validFiles: PendingAttachment[] = [];

    for (const file of selected) {
      const contentType = attachmentContentType(file);
      if (!contentType) {
        toast.error(`"${file.name}" файлын төрөл дэмжигдэхгүй байна.`);
      } else if (file.size === 0) {
        toast.error(`"${file.name}" файл хоосон байна.`);
      } else if (file.size > MAX_FILE_SIZE) {
        toast.error(`"${file.name}" файл 10 MB-аас бага байх ёстой.`);
      } else {
        validFiles.push({ id: crypto.randomUUID(), file, contentType });
      }
    }

    onFilesChange((current) => [...current, ...validFiles]);
    event.currentTarget.value = "";
  };

  return (
    <div className="space-y-2 md:col-span-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="file"
        accept={ACCEPTED_TYPES}
        multiple
        disabled={disabled}
        onChange={addFiles}
      />
      {existingFiles.length ? (
        <ul className="space-y-2">
          {existingFiles.map((attachment) => (
            <li key={attachment.id} className="flex items-center gap-2 text-sm">
              <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <a
                className="min-w-0 flex-1 truncate text-primary underline-offset-4 hover:underline"
                href={attachment.href}
                target="_blank"
                rel="noreferrer"
              >
                {attachment.fileName}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">
                {(attachment.size / (1024 * 1024)).toFixed(1)} MB
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length ? (
        <ul className="space-y-2">
          {files.map(({ id: fileId, file }) => (
            <li key={fileId} className="flex items-center gap-2 text-sm">
              <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {(file.size / (1024 * 1024)).toFixed(1)} MB
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`${file.name} файлыг хасах`}
                onClick={() =>
                  onFilesChange((current) => current.filter((item) => item.id !== fileId))
                }
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">
        JPG, PNG, WebP зураг болон PDF файл, тус бүр 10 MB хүртэл.
      </p>
    </div>
  );
}

function attachmentContentType(file: File): AttachmentContentType | null {
  if (
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/webp" ||
    file.type === "application/pdf"
  ) {
    return file.type;
  }
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  if (extension === "pdf") return "application/pdf";
  return null;
}
