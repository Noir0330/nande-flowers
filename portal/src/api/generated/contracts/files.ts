// Generated from backend/packages/contracts/src. Do not edit by hand.
// Regenerate with: cd backend && pnpm gen:contracts
import { z } from "zod";

export const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ALLOWED_ATTACHMENT_TYPES = [...ALLOWED_UPLOAD_TYPES, "application/pdf"] as const;
export const ALLOWED_VIDEO_UPLOAD_TYPES = ["video/mp4"] as const;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

export const uploadScopeSchema = z.enum(["media", "image", "avatar", "video", "attachment"]);
export type UploadScope = z.infer<typeof uploadScopeSchema>;

const uploadContentTypeSchema = z.enum([
  ...ALLOWED_UPLOAD_TYPES,
  ...ALLOWED_VIDEO_UPLOAD_TYPES,
  "application/pdf",
]);

export const optimizedAvatarKeySchema = z
  .string()
  .regex(
    /^avatar\/[0-9a-f-]{36}\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}-optimized\.webp$/,
    "Invalid avatar key",
  );

export const presignUploadSchema = z
  .object({
    contentType: uploadContentTypeSchema,
    contentLength: z.number().int().positive(),
    scope: uploadScopeSchema,
    /** users:update holders may upload an avatar for a user they administer. */
    ownerId: z.uuid().optional(),
  })
  .superRefine((input, context) => {
    if (input.scope === "attachment") {
      if (!(ALLOWED_ATTACHMENT_TYPES as readonly string[]).includes(input.contentType)) {
        context.addIssue({
          code: "custom",
          message: "Only images and PDF files are allowed for attachments",
          path: ["contentType"],
        });
      }
      if (input.contentLength > MAX_UPLOAD_BYTES) {
        context.addIssue({
          code: "custom",
          message: "The attachment must be 10 MB or smaller",
          path: ["contentLength"],
        });
      }
      return;
    }

    if (input.contentType === "application/pdf") {
      context.addIssue({
        code: "custom",
        message: "PDF files are only allowed for attachments",
        path: ["contentType"],
      });
      return;
    }

    const isVideoScope = input.scope === "video";
    const isVideoType = input.contentType === "video/mp4";
    if (isVideoScope !== isVideoType) {
      context.addIssue({
        code: "custom",
        message: isVideoScope ? "Videos must be MP4 files" : "Video uploads are not allowed here",
        path: ["contentType"],
      });
    }
    const maxBytes = isVideoScope ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
    if (input.contentLength > maxBytes) {
      context.addIssue({
        code: "custom",
        message: isVideoScope
          ? "The video must be 100 MB or smaller"
          : "The image must be 10 MB or smaller",
        path: ["contentLength"],
      });
    }
  });
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;

export const presignUploadResponseSchema = z.object({
  /** The browser uploads directly to this URL. */
  uploadUrl: z.string(),
  key: z.string(),
  publicUrl: z.string().optional(),
  expiresInSeconds: z.number().int(),
});
export type PresignUploadResponse = z.infer<typeof presignUploadResponseSchema>;

export const completeUploadSchema = z.object({
  key: z.string().min(1).max(500),
  scope: uploadScopeSchema,
  ownerId: z.uuid().optional(),
});
export type CompleteUploadInput = z.infer<typeof completeUploadSchema>;

export const completeUploadResponseSchema = z.object({
  key: z.string(),
  publicUrl: z.string().optional(),
  optimized: z.boolean(),
});
export type CompleteUploadResponse = z.infer<typeof completeUploadResponseSchema>;
