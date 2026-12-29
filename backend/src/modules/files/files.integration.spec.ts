import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/storage/s3", () => ({
  presignUpload: vi.fn(async () => ({
    uploadUrl: "http://storage.test/upload",
    key: "media/key",
    expiresInSeconds: 300,
  })),
  publicObjectUrl: (key: string) => `http://storage.test/${key}`,
}));
vi.mock("./imageUploadService", () => ({
  completeUpload: vi.fn(async () => ({ key: "media/key", optimized: false })),
}));

import { presignUpload } from "@/lib/storage/s3";
import { api, bearer, createUser, login, PREFIX, resetDatabase, seedRoles } from "@/test/helpers";

describe("Reusable uploads", () => {
  let token: string;
  let viewer: string;
  let userId: string;
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
    const roles = await seedRoles();
    userId = (
      await createUser({
        email: "admin@example.test",
        password: "TestPassword123!",
        roleId: roles.admin,
      })
    ).id;
    await createUser({
      email: "viewer@example.test",
      password: "TestPassword123!",
      roleId: roles.viewer,
    });
    token = await login("admin@example.test", "TestPassword123!");
    viewer = await login("viewer@example.test", "TestPassword123!");
  });
  it("requires upload permission for presigning and completing uploads", async () => {
    for (const path of ["/files/presign", "/files/complete"]) {
      await api().post(`${PREFIX}${path}`).send({}).expect(401);
      await api().post(`${PREFIX}${path}`).set(bearer(viewer)).send({}).expect(403);
    }
  });
  it("accepts generic media and rejects deleted business upload scopes", async () => {
    const input = { scope: "media", contentType: "image/png", contentLength: 1024 };
    await api().post(`${PREFIX}/files/presign`).set(bearer(token)).send(input).expect(200);
    expect(presignUpload).toHaveBeenCalledWith(input, userId);
    await api()
      .post(`${PREFIX}/files/presign`)
      .set(bearer(token))
      .send({ ...input, scope: "website-home" })
      .expect(400);
  });
  it("supports owned avatars but rejects an explicit owner for generic media", async () => {
    const input = {
      scope: "avatar",
      contentType: "image/png",
      contentLength: 1024,
      ownerId: userId,
    };
    await api().post(`${PREFIX}/files/presign`).set(bearer(token)).send(input).expect(200);
    await api()
      .post(`${PREFIX}/files/presign`)
      .set(bearer(token))
      .send({ ...input, scope: "media" })
      .expect(400);
  });
});
