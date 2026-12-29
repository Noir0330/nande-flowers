import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/** Objects are uploaded directly to S3-compatible storage with a presigned URL. */
export const s3 = new S3Client({
  region: env.S3_REGION,
  ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  requestChecksumCalculation: "WHEN_REQUIRED",
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
});

const publicSigner = env.S3_PUBLIC_ENDPOINT
  ? new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_PUBLIC_ENDPOINT,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    })
  : s3;

/** Create the bucket for local development; provision it separately in production. */
export async function ensureBucket(): Promise<void> {
  try {
    try {
      await s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    } catch {
      await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
    }
    if (env.S3_ENDPOINT) {
      await s3.send(
        new PutBucketPolicyCommand({
          Bucket: env.S3_BUCKET,
          Policy: JSON.stringify({
            Version: "2012-10-17",
            Statement: [
              {
                Sid: "PublicMedia",
                Effect: "Allow",
                Principal: "*",
                Action: ["s3:GetObject"],
                Resource: [
                  `arn:aws:s3:::${env.S3_BUCKET}/media/*`,
                  `arn:aws:s3:::${env.S3_BUCKET}/image/*`,
                  `arn:aws:s3:::${env.S3_BUCKET}/avatar/*`,
                  `arn:aws:s3:::${env.S3_BUCKET}/video/*`,
                  `arn:aws:s3:::${env.S3_BUCKET}/video/*`,
                ],
              },
            ],
          }),
        }),
      );
    }
  } catch (error) {
    logger.error({ err: error, bucket: env.S3_BUCKET }, "Object storage setup failed");
  }
}

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "application/pdf": "pdf",
};

/** Only allow the file types accepted by the upload contract. */
export const ALLOWED_CONTENT_TYPES = Object.keys(EXTENSION);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

export type PresignInput = {
  contentType: string;
  contentLength: number;
  scope: string;
};

export type PresignResult = {
  uploadUrl: string;
  key: string;
  publicUrl?: string;
  expiresInSeconds: number;
};

export async function presignUpload(input: PresignInput, ownerId?: string): Promise<PresignResult> {
  if ((input.scope === "avatar" || input.scope === "attachment") && !ownerId) {
    throw new Error("This upload scope requires an owner");
  }
  // Generate the key server-side to prevent guessed paths and overwrites.
  const extension = EXTENSION[input.contentType] ?? "bin";
  const scope =
    input.scope === "avatar" || input.scope === "attachment"
      ? `${input.scope}/${ownerId}`
      : input.scope;
  const key = `${scope}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${extension}`;

  const expiresInSeconds = 300;
  const uploadUrl = await getSignedUrl(
    publicSigner,
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: input.contentType,
      // S3 rejects a different content length because this value is signed.
      ContentLength: input.contentLength,
    }),
    { expiresIn: expiresInSeconds },
  );

  return {
    uploadUrl,
    key,
    ...(input.scope !== "attachment" ? { publicUrl: publicObjectUrl(key) } : {}),
    expiresInSeconds,
  };
}

export function publicObjectUrl(key: string): string {
  return `${env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
}

export async function presignAttachmentDownload(key: string, fileName: string): Promise<string> {
  const encodedName = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return getSignedUrl(
    publicSigner,
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodedName}`,
    }),
    { expiresIn: 60 },
  );
}

export async function getObject(key: string) {
  return s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

export async function getObjectHeader(key: string, start: number, end: number): Promise<string> {
  const object = await s3.send(
    new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Range: `bytes=${start}-${end}` }),
  );
  if (!object.Body) return "";
  return Buffer.from(await object.Body.transformToByteArray()).toString("ascii");
}

export async function headObject(key: string) {
  return s3.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

export async function putObject(input: {
  key: string;
  body: Readable;
  contentType: string;
  contentLength: number;
}): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      ContentLength: input.contentLength,
    }),
  );
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}
