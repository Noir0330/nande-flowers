import { describe, expect, it } from "vitest";
import { presignUploadSchema } from "./files";
import { PERMISSIONS, SYSTEM_ROLE_NAMES, SYSTEM_ROLES } from "./permissions";
import { roleSettingsUpdateSchema, userCreateSchema } from "./users";

describe("Starter contracts", () => {
  it("seeds only admin with reusable platform permissions", () => {
    expect(SYSTEM_ROLE_NAMES).toEqual(["admin"]);
    expect(SYSTEM_ROLES.admin.permissions).toEqual(PERMISSIONS);
    expect(
      PERMISSIONS.some((permission) => /cases|clients|advisory|calendar|website/.test(permission)),
    ).toBe(false);
  });
  it("validates permission uniqueness and dependencies", () => {
    expect(
      roleSettingsUpdateSchema.safeParse({
        version: 0,
        permissions: ["admin:access", "admin:access"],
      }).success,
    ).toBe(false);
    expect(
      roleSettingsUpdateSchema.safeParse({ version: 0, permissions: ["users:create"] }).success,
    ).toBe(false);
    expect(
      roleSettingsUpdateSchema.safeParse({
        version: 0,
        permissions: ["users:read", "users:create"],
      }).success,
    ).toBe(true);
  });
  it("keeps account creation independent of published team profiles", () => {
    const user = userCreateSchema.parse({
      email: "ADMIN@EXAMPLE.TEST",
      name: "Admin",
      password: "Password123!",
      roleId: "00000000-0000-4000-8000-000000000001",
      branchId: null,
    });
    expect(user.email).toBe("admin@example.test");
    expect(user).not.toHaveProperty("isPublished");
  });
  it("retains generic image, video and private attachment scopes and their size/type limits", () => {
    expect(
      presignUploadSchema.safeParse({
        scope: "attachment",
        contentType: "application/pdf",
        contentLength: 1024,
      }).success,
    ).toBe(true);
    expect(
      presignUploadSchema.safeParse({
        scope: "media",
        contentType: "application/pdf",
        contentLength: 1024,
      }).success,
    ).toBe(false);
    expect(
      presignUploadSchema.safeParse({
        scope: "video",
        contentType: "video/mp4",
        contentLength: 1024,
      }).success,
    ).toBe(true);
    expect(
      presignUploadSchema.safeParse({
        scope: "avatar",
        contentType: "image/png",
        contentLength: 11 * 1024 * 1024,
      }).success,
    ).toBe(false);
  });
});
