import { execFile } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { badRequest } from "@/lib/errors";
import { deleteObject, getObject, publicObjectUrl, putObject } from "@/lib/storage/s3";

const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1080;
const FRAME_RATE = 25;
const VIDEO_BITRATE = "3400k";
const runFile = promisify(execFile);

export function optimizedVideoKey(sourceKey: string): string {
  return sourceKey.replace(/\.mp4$/, "-optimized.mp4");
}

async function downloadObject(key: string, destination: string): Promise<void> {
  const object = await getObject(key);
  if (!object.Body) throw badRequest("Uploaded file was not found");
  await pipeline(
    Readable.fromWeb(object.Body.transformToWebStream()),
    createWriteStream(destination),
  );
}

async function transcodeVideo(sourcePath: string, outputPath: string): Promise<void> {
  try {
    await runFile(
      "ffmpeg",
      [
        "-y",
        "-i",
        sourcePath,
        "-map",
        "0:v:0",
        "-map",
        "0:a?",
        "-vf",
        `scale=${MAX_WIDTH}:${MAX_HEIGHT}:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=${FRAME_RATE}`,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-profile:v",
        "high",
        "-level:v",
        "4.1",
        "-pix_fmt",
        "yuv420p",
        "-b:v",
        VIDEO_BITRATE,
        "-maxrate",
        "3800k",
        "-bufsize",
        "6800k",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outputPath,
      ],
      { timeout: 120_000, maxBuffer: 1_024 * 1_024 },
    );
  } catch {
    throw badRequest("The uploaded video could not be optimized");
  }
}

/** Converts a validated MP4 upload to the shared public web-video profile. */
export async function optimizeVideoUpload(sourceKey: string) {
  const directory = await mkdtemp(join(tmpdir(), "starter-video-"));
  const sourcePath = join(directory, basename(sourceKey));
  const outputKey = optimizedVideoKey(sourceKey);
  const outputPath = join(directory, basename(outputKey));
  try {
    await downloadObject(sourceKey, sourcePath);
    await transcodeVideo(sourcePath, outputPath);
    const output = await stat(outputPath);
    await putObject({
      key: outputKey,
      body: createReadStream(outputPath),
      contentType: "video/mp4",
      contentLength: output.size,
    });
    await deleteObject(sourceKey);
    return { key: outputKey, publicUrl: publicObjectUrl(outputKey), optimized: true };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
