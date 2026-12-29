import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { api, bearer, createUser, login, PREFIX, resetDatabase, seedRoles } from "@/test/helpers";

const email = "admin@example.test";
const password = "Test1234!";

describe("Admin authentication", () => {
  let roles: Record<string, string>;
  let adminUserId: string;

  beforeEach(async () => {
    await resetDatabase();
    roles = await seedRoles();
    const admin = await createUser({ email, password, roleId: roles.admin });
    adminUserId = admin.id;
  });

  it("signs in and sets an HTTP-only session cookie", async () => {
    const response = await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(200);
    expect(response.body.accessToken).toBeTruthy();
    expect([response.headers["set-cookie"]].flat().join()).toContain("sid=");
    expect([response.headers["set-cookie"]].flat().join()).toContain("HttpOnly");
  });

  it("does not reveal whether the email exists", async () => {
    const wrongPassword = await api()
      .post(`${PREFIX}/auth/login`)
      .send({ email, password: "wrong-password" })
      .expect(401);
    const unknownEmail = await api()
      .post(`${PREFIX}/auth/login`)
      .send({ email: "unknown@example.test", password })
      .expect(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it("allows repeated sign-in and sign-out without a cooldown", async () => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const response = await api()
        .post(`${PREFIX}/auth/login`)
        .send({ email, password })
        .expect(200);
      expect(response.headers.ratelimit).toBeUndefined();
      expect(response.headers["retry-after"]).toBeUndefined();
      const authorization = bearer(response.body.accessToken);
      await api().get(`${PREFIX}/auth/me`).set(authorization).expect(200);
      await api().post(`${PREFIX}/auth/logout`).set(authorization).expect(204);
      await api().get(`${PREFIX}/auth/me`).set(authorization).expect(401);
    }
  });

  it("allows immediate sign-in after repeated invalid credentials", async () => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const response = await api()
        .post(`${PREFIX}/auth/login`)
        .send({ email, password: "wrong-password" })
        .expect(401);
      expect(response.headers.ratelimit).toBeUndefined();
      expect(response.headers["retry-after"]).toBeUndefined();
    }
    const token = await login(email, password);
    await api().get(`${PREFIX}/auth/me`).set(bearer(token)).expect(200);
  });

  it("requires authentication for the current admin", async () => {
    await api().get(`${PREFIX}/auth/me`).expect(401);
    const token = await login(email, password);
    const response = await api().get(`${PREFIX}/auth/me`).set(bearer(token)).expect(200);
    expect(response.body.user.email).toBe(email);
    expect(response.body.role.name).toBe("admin");
    expect(response.body.branch).toBeNull();
    expect(response.body.permissions).toContain("admin:access");
    expect(response.body.user.phone).toBeNull();
    expect(response.body.user.avatarUrl).toBeNull();
    expect(response.body.user.version).toBe(0);
  });

  it("requires admin access to update the current profile", async () => {
    await api().patch(`${PREFIX}/auth/me`).send({ version: 0, name: "No auth" }).expect(401);

    await createUser({
      email: "viewer@example.test",
      password,
      roleId: roles.viewer,
    });
    const viewerToken = await login("viewer@example.test", password);
    await api()
      .patch(`${PREFIX}/auth/me`)
      .set(bearer(viewerToken))
      .send({ version: 0, name: "Viewer" })
      .expect(403);
  });

  it("updates the current user profile with optimistic locking and audits changed fields", async () => {
    const token = await login(email, password);
    const avatarKey = `avatar/${adminUserId}/2026-11-12/00000000-0000-0000-0000-000000000000-optimized.webp`;
    const response = await api()
      .patch(`${PREFIX}/auth/me`)
      .set(bearer(token))
      .send({
        version: 0,
        name: "Updated Admin",
        email: "updated@example.test",
        phone: "+976 9911 2233",
        avatarKey,
      })
      .expect(200);

    expect(response.body.user).toMatchObject({
      id: adminUserId,
      name: "Updated Admin",
      email: "updated@example.test",
      phone: "+976 9911 2233",
      version: 1,
    });
    expect(response.body.user.avatarUrl).toContain(avatarKey);
    await expect(
      prisma.auditLog.findFirst({
        where: { resource: "user-profile", resourceId: adminUserId, action: "update" },
      }),
    ).resolves.toMatchObject({
      meta: { changed: ["name", "email", "phone", "avatar"] },
    });

    await api()
      .patch(`${PREFIX}/auth/me`)
      .set(bearer(token))
      .send({ version: 0, name: "Stale update" })
      .expect(409);
  });

  it("rejects another user's avatar key and duplicate profile email", async () => {
    const token = await login(email, password);
    const other = await createUser({
      email: "other@example.test",
      password,
      roleId: roles.admin,
    });
    const otherAvatar = `avatar/${other.id}/2026-11-12/00000000-0000-0000-0000-000000000000-optimized.webp`;

    await api()
      .patch(`${PREFIX}/auth/me`)
      .set(bearer(token))
      .send({ version: 0, avatarKey: otherAvatar })
      .expect(400);
    await api()
      .patch(`${PREFIX}/auth/me`)
      .set(bearer(token))
      .send({ version: 0, email: "other@example.test" })
      .expect(409);
  });

  it("rotates refresh tokens and invalidates the family on reuse", async () => {
    const first = await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(200);
    const second = await api()
      .post(`${PREFIX}/auth/refresh`)
      .send({ refreshToken: first.body.refreshToken })
      .expect(200);
    expect(second.body.refreshToken).not.toBe(first.body.refreshToken);
    await api()
      .post(`${PREFIX}/auth/refresh`)
      .send({ refreshToken: first.body.refreshToken })
      .expect(401);
    await api()
      .post(`${PREFIX}/auth/refresh`)
      .send({ refreshToken: second.body.refreshToken })
      .expect(401);
  });

  it("blocks disabled admins even with a valid token", async () => {
    const token = await login(email, password);
    await prisma.user.updateMany({ where: { email }, data: { status: "DISABLED" } });
    await api().get(`${PREFIX}/auth/me`).set(bearer(token)).expect(401);
  });

  it("destroys the session on sign out", async () => {
    const token = await login(email, password);
    await api().post(`${PREFIX}/auth/logout`).set(bearer(token)).expect(204);
    await api().get(`${PREFIX}/auth/me`).set(bearer(token)).expect(401);
  });
});
