import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { files as filesContract } from "@starter/contracts";
import sharp from "sharp";
import { badRequest } from "@/lib/errors";
import {
  ALLOWED_CONTENT_TYPES,
  deleteObject,
  getObject,
  getObjectHeader,
  headObject,
  MAX_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  publicObjectUrl,
  putObject,
} from "@/lib/storage/s3";
import { optimizeVideoUpload } from "./videoUploadService";

const IMAGE_FORMATS = new Set(["jpeg", "png", "webp"]);
const CONTENT_TYPE_FORMAT: Record<string, string> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_INPUT_PIXELS = 40_000_000;
const MAX_AVATAR_EDGE = 1024;
const MAX_CONTENT_WIDTH = 1200;
const MAX_CONTENT_HEIGHT = 800;

function assertOwnedKey(key: string, scope: filesContract.UploadScope, userId: string): void {
  const prefix = scope === "avatar" || scope === "attachment" ? `${scope}/${userId}` : scope;
  const extension =
    scope === "video" ? "mp4" : scope === "attachment" ? "jpg|png|webp|pdf" : "jpg|png|webp";
  const keyPattern = new RegExp(
    `^${prefix}/\\d{4}-\\d{2}-\\d{2}/[0-9a-f-]{36}\\.(?:${extension})$`,
  );
  if (!keyPattern.test(key)) throw badRequest("Invalid upload key");
}

export function optimizedImageKey(sourceKey: string): string {
  return sourceKey.replace(/\.[^.]+$/, "-optimized.webp");
}

async function downloadObject(key: string, destination: string): Promise<void> {
  const object = await getObject(key);
  if (!object.Body) throw badRequest("Uploaded file was not found");
  await pipeline(
    Readable.fromWeb(object.Body.transformToWebStream()),
    createWriteStream(destination),
  );
}

async function inspectImage(path: string) {
  try {
    const metadata = await sharp(path, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    if (
      !metadata.format ||
      !IMAGE_FORMATS.has(metadata.format) ||
      !metadata.width ||
      !metadata.height
    ) {
      throw new Error("Unsupported image metadata");
    }
    return metadata;
  } catch {
    throw badRequest("The uploaded file is not a valid image");
  }
}

export async function completeUpload(
  input: filesContract.CompleteUploadInput,
  userId: string,
): Promise<filesContract.CompleteUploadResponse> {
  assertOwnedKey(input.key, input.scope, userId);
  const object = await headObject(input.key);
  const maxBytes = input.scope === "video" ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
  if (
    !object.ContentType ||
    !ALLOWED_CONTENT_TYPES.includes(object.ContentType) ||
    !object.ContentLength ||
    object.ContentLength > maxBytes
  ) {
    throw badRequest("The uploaded file type or size is invalid");
  }

  if (input.scope === "attachment") {
    const allowedTypes: readonly string[] = [...filesContract.ALLOWED_ATTACHMENT_TYPES];
    if (!allowedTypes.includes(object.ContentType)) {
      throw badRequest("Only images and PDF files are allowed for attachments");
    }
    if (
      object.ContentType === "application/pdf" &&
      (await getObjectHeader(input.key, 0, 3)) !== "%PDF"
    ) {
      throw badRequest("The uploaded PDF file is invalid");
    }
    if (object.ContentType !== "application/pdf") {
      const directory = await mkdtemp(join(tmpdir(), "starter-attachment-"));
      const sourcePath = join(directory, basename(input.key));
      try {
        await downloadObject(input.key, sourcePath);
        const metadata = await inspectImage(sourcePath);
        if (CONTENT_TYPE_FORMAT[object.ContentType] !== metadata.format) {
          throw badRequest("The uploaded image MIME type does not match its content");
        }
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }
    return { key: input.key, optimized: false };
  }

  if (input.scope === "video") {
    if (object.ContentType !== "video/mp4" || (await getObjectHeader(input.key, 4, 7)) !== "ftyp") {
      throw badRequest("The uploaded video is not a valid MP4 file");
    }
    return optimizeVideoUpload(input.key);
  }

  if (object.ContentType === "video/mp4") {
    throw badRequest("Video uploads are only allowed for the video scope");
  }

  if (input.scope === "media") {
    if (object.ContentType === "application/pdf") {
      throw badRequest("PDF files are only allowed for attachments");
    }
    return { key: input.key, publicUrl: publicObjectUrl(input.key), optimized: false };
  }

  const directory = await mkdtemp(join(tmpdir(), "starter-image-"));
  const sourcePath = join(directory, basename(input.key));
  try {
    await downloadObject(input.key, sourcePath);
    const metadata = await inspectImage(sourcePath);
    if (CONTENT_TYPE_FORMAT[object.ContentType] !== metadata.format) {
      throw badRequest("The uploaded image MIME type does not match its content");
    }

    const outputKey = optimizedImageKey(input.key);
    const outputPath = join(directory, basename(outputKey));
    const dimensions =
      input.scope === "avatar"
        ? { width: MAX_AVATAR_EDGE, height: MAX_AVATAR_EDGE }
        : { width: MAX_CONTENT_WIDTH, height: MAX_CONTENT_HEIGHT };
    await sharp(sourcePath, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ ...dimensions, fit: "inside", withoutEnlargement: true })
      .webp({ quality: input.scope === "avatar" ? 86 : 82, effort: 4 })
      .toFile(outputPath);
    const output = await stat(outputPath);
    await putObject({
      key: outputKey,
      body: createReadStream(outputPath),
      contentType: "image/webp",
      contentLength: output.size,
    });
    await deleteObject(input.key);
    return { key: outputKey, publicUrl: publicObjectUrl(outputKey), optimized: true };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
