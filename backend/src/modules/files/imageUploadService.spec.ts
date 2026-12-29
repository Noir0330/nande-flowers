import type { Readable } from "node:stream";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  deleteObject: vi.fn(),
  getObject: vi.fn(),
  getObjectHeader: vi.fn(),
  headObject: vi.fn(),
  putObject: vi.fn(),
}));

vi.mock("@/lib/storage/s3", () => ({
  ALLOWED_CONTENT_TYPES: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
  MAX_UPLOAD_BYTES: 10 * 1024 * 1024,
  publicObjectUrl: (key: string) => `https://cdn.test/${key}`,
  ...storage,
}));

import { completeUpload, optimizedImageKey } from "./imageUploadService";

function objectBody(bytes: Uint8Array) {
  return {
    transformToWebStream: () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
  };
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("avatar image completion", () => {
  it("resizes an owned avatar, converts it to WebP, and removes the source", async () => {
    const userId = "11111111-1111-1111-1111-111111111111";
    const source = await sharp({
      create: { width: 2400, height: 1600, channels: 3, background: "#800020" },
    })
      .jpeg()
      .toBuffer();
    storage.headObject.mockResolvedValue({
      ContentType: "image/jpeg",
      ContentLength: source.length,
    });
    storage.getObject.mockResolvedValue({ Body: objectBody(source) });
    let optimized: Buffer | undefined;
    storage.putObject.mockImplementation(async ({ body }: { body: Readable }) => {
      optimized = await streamToBuffer(body);
    });

    const key = `avatar/${userId}/2026-11-12/00000000-0000-0000-0000-000000000000.jpg`;
    const result = await completeUpload({ key, scope: "avatar" }, userId);

    expect(result).toEqual({
      key: optimizedImageKey(key),
      publicUrl: `https://cdn.test/${optimizedImageKey(key)}`,
      optimized: true,
    });
    expect(storage.deleteObject).toHaveBeenCalledWith(key);
    expect(optimized).toBeDefined();
    const metadata = await sharp(optimized).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(1024);
    expect(metadata.height).toBe(683);
  });

  it("rejects another user's key before reading storage", async () => {
    const key =
      "avatar/22222222-2222-2222-2222-222222222222/2026-11-12/00000000-0000-0000-0000-000000000000.jpg";
    await expect(
      completeUpload({ key, scope: "avatar" }, "11111111-1111-1111-1111-111111111111"),
    ).rejects.toMatchObject({ status: 400 });
    expect(storage.headObject).not.toHaveBeenCalled();
  });

  it("rejects bytes that are not a valid image", async () => {
    const userId = "11111111-1111-1111-1111-111111111111";
    const key = `avatar/${userId}/2026-11-12/00000000-0000-0000-0000-000000000000.jpg`;
    storage.headObject.mockResolvedValue({ ContentType: "image/jpeg", ContentLength: 12 });
    storage.getObject.mockResolvedValue({
      Body: objectBody(new TextEncoder().encode("not an image")),
    });

    await expect(completeUpload({ key, scope: "avatar" }, userId)).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe("private attachment completion", () => {
  it("accepts a valid private PDF uploaded under the current user's key", async () => {
    const userId = "11111111-1111-1111-1111-111111111111";
    const key = `attachment/${userId}/2026-11-12/00000000-0000-0000-0000-000000000000.pdf`;
    storage.headObject.mockResolvedValue({
      ContentType: "application/pdf",
      ContentLength: 4,
    });
    storage.getObjectHeader.mockResolvedValue("%PDF");

    await expect(completeUpload({ key, scope: "attachment" }, userId)).resolves.toEqual({
      key,
      optimized: false,
    });
  });

  it("rejects an private attachment uploaded under another user's key", async () => {
    const key =
      "attachment/22222222-2222-2222-2222-222222222222/2026-11-12/00000000-0000-0000-0000-000000000000.pdf";
    await expect(
      completeUpload({ key, scope: "attachment" }, "11111111-1111-1111-1111-111111111111"),
    ).rejects.toMatchObject({ status: 400 });
    expect(storage.headObject).not.toHaveBeenCalled();
  });

  it("does not allow PDFs to use the public media scope", async () => {
    const key = "media/2026-11-12/00000000-0000-0000-0000-000000000000.jpg";
    storage.headObject.mockResolvedValue({
      ContentType: "application/pdf",
      ContentLength: 4,
    });

    await expect(completeUpload({ key, scope: "media" }, "unused-user-id")).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe.each(["image"] as const)("%s image completion", (scope) => {
  it("bounds an image, converts it to WebP, and removes the source", async () => {
    const source = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: "#f2eadf" },
    })
      .png()
      .toBuffer();
    storage.headObject.mockResolvedValue({
      ContentType: "image/png",
      ContentLength: source.length,
    });
    storage.getObject.mockResolvedValue({ Body: objectBody(source) });
    let optimized: Buffer | undefined;
    storage.putObject.mockImplementation(async ({ body }: { body: Readable }) => {
      optimized = await streamToBuffer(body);
    });

    const key = `${scope}/2026-11-12/00000000-0000-0000-0000-000000000000.png`;
    const result = await completeUpload({ key, scope }, "unused-user-id");

    expect(result).toEqual({
      key: optimizedImageKey(key),
      publicUrl: `https://cdn.test/${optimizedImageKey(key)}`,
      optimized: true,
    });
    expect(storage.deleteObject).toHaveBeenCalledWith(key);
    expect(optimized).toBeDefined();
    const metadata = await sharp(optimized).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(1200);
    expect(metadata.height).toBe(800);
  });
});
