import { randomUUID } from "node:crypto";
import { PERMISSIONS, PROTECTED_ADMIN_PERMISSIONS } from "@starter/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { api, bearer, createUser, login, PREFIX, resetDatabase, seedRoles } from "@/test/helpers";

const password = "StarterTestPassword123!";
describe("Reusable user administration", () => {
  let roles: Awaited<ReturnType<typeof seedRoles>>;
  let token: string;
  let adminId: string;
  beforeEach(async () => {
    await resetDatabase();
    roles = await seedRoles();
    adminId = (await createUser({ email: "admin@example.test", password, roleId: roles.admin })).id;
    token = await login("admin@example.test", password);
  });
  const input = (roleId: string, extra: Record<string, unknown> = {}) => ({
    name: "New user",
    email: "new@example.test",
    password,
    roleId,
    branchId: null,
    ...extra,
  });
  it("protects every administration endpoint for anonymous and permissionless accounts", async () => {
    await createUser({ email: "viewer@example.test", password, roleId: roles.viewer });
    const viewer = await login("viewer@example.test", password);
    for (const [method, path, body] of [
      ["get", "/users", undefined],
      ["get", "/users/options", undefined],
      ["post", "/users", input(roles.admin)],
      ["patch", `/users/${adminId}`, { version: 0, name: "Changed" }],
      ["delete", `/users/${adminId}`, { version: 0 }],
      ["patch", `/users/roles/${roles.admin}`, { version: 0, permissions: PERMISSIONS }],
    ] as const) {
      for (const auth of [null, viewer]) {
        const request = api()[method](`${PREFIX}${path}`);
        if (auth) request.set(bearer(auth));
        if (body) request.send(body);
        await request.expect(auth ? 403 : 401);
      }
    }
  });
  it("creates an account with optional branch and returns only reusable account fields", async () => {
    const branch = await prisma.branch.create({ data: { name: "Test branch" } });
    const created = await api()
      .post(`${PREFIX}/users`)
      .set(bearer(token))
      .send(input(roles.admin, { branchId: branch.id }))
      .expect(201);
    expect(created.body).toMatchObject({
      name: "New user",
      role: { name: "admin" },
      branch: { id: branch.id },
      version: 0,
    });
    expect(created.body.passwordHash).toBeUndefined();
    expect(created.body.teamProfile).toBeUndefined();
    const options = await api().get(`${PREFIX}/users/options`).set(bearer(token)).expect(200);
    expect(
      options.body.roles.find((role: { name: string }) => role.name === "admin").caseReadScope,
    ).toBeUndefined();
    const result = await api()
      .get(`${PREFIX}/users`)
      .set(bearer(token))
      .query({ branchId: branch.id, search: "NEW@" })
      .expect(200);
    expect(result.body.total).toBe(1);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { resourceId: created.body.id, action: "create" },
    });
    expect(JSON.stringify(audit)).not.toContain(password);
  });
  it("supports future roles from stored permissions without role-name or branch policies", async () => {
    const role = await prisma.role.create({
      data: { name: "future_reader", permissions: ["admin:access", "users:read"] },
    });
    await createUser({ email: "reader@example.test", password, roleId: role.id });
    const reader = await login("reader@example.test", password);
    const me = await api().get(`${PREFIX}/auth/me`).set(bearer(reader)).expect(200);
    expect(me.body.role.name).toBe("future_reader");
    await api().get(`${PREFIX}/users`).set(bearer(reader)).expect(200);
    await api().post(`${PREFIX}/users`).set(bearer(reader)).send(input(roles.admin)).expect(403);
  });
  it("rejects unknown roles and inactive branches, and handles duplicate email", async () => {
    await api().post(`${PREFIX}/users`).set(bearer(token)).send(input(randomUUID())).expect(400);
    const branch = await prisma.branch.create({ data: { name: "Inactive", isActive: false } });
    await api()
      .post(`${PREFIX}/users`)
      .set(bearer(token))
      .send(input(roles.admin, { branchId: branch.id }))
      .expect(400);
    await api()
      .post(`${PREFIX}/users`)
      .set(bearer(token))
      .send(input(roles.admin, { email: "admin@example.test" }))
      .expect(409);
  });
  it("updates versioned users and rejects stale edits without losing changes", async () => {
    const other = await createUser({ email: "other@example.test", password, roleId: roles.admin });
    await api()
      .patch(`${PREFIX}/users/${other.id}`)
      .set(bearer(token))
      .send({ version: 0, name: "Updated" })
      .expect(200);
    await api()
      .patch(`${PREFIX}/users/${other.id}`)
      .set(bearer(token))
      .send({ version: 0, name: "Stale" })
      .expect(409);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).name).toBe("Updated");
  });
  it("revokes sessions and refresh tokens when an administrator resets a password", async () => {
    const other = await createUser({ email: "other@example.test", password, roleId: roles.admin });
    const signedIn = await api()
      .post(`${PREFIX}/auth/login`)
      .send({ email: other.email, password })
      .expect(200);
    await api()
      .patch(`${PREFIX}/users/${other.id}`)
      .set(bearer(token))
      .send({ version: 0, password: "Replacement123!" })
      .expect(200);
    await api().get(`${PREFIX}/auth/me`).set(bearer(signedIn.body.accessToken)).expect(401);
    await api()
      .post(`${PREFIX}/auth/refresh`)
      .send({ refreshToken: signedIn.body.refreshToken })
      .expect(401);
  });
  it("soft deletes accounts, revokes access and audits the deletion", async () => {
    const other = await createUser({ email: "other@example.test", password, roleId: roles.admin });
    const otherToken = await login(other.email, password);
    await api()
      .delete(`${PREFIX}/users/${other.id}`)
      .set(bearer(token))
      .send({ version: 0 })
      .expect(204);
    await api().get(`${PREFIX}/auth/me`).set(bearer(otherToken)).expect(401);
    const list = await api().get(`${PREFIX}/users`).set(bearer(token)).expect(200);
    expect(list.body.items.some((user: { id: string }) => user.id === other.id)).toBe(false);
    expect(await prisma.auditLog.count({ where: { action: "delete", resourceId: other.id } })).toBe(
      1,
    );
  });
  it("keeps the last administrator enabled and assigned management permissions", async () => {
    for (const patch of [{ status: "DISABLED" }, { roleId: roles.viewer }]) {
      await api()
        .patch(`${PREFIX}/users/${adminId}`)
        .set(bearer(token))
        .send({ version: 0, ...patch })
        .expect(400);
    }
    await api()
      .delete(`${PREFIX}/users/${adminId}`)
      .set(bearer(token))
      .send({ version: 0 })
      .expect(400);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
    expect(user.version).toBe(0);
    expect(user.status).toBe("ACTIVE");
  });
  it("protects the last administrator during concurrent deletion requests", async () => {
    const other = await createUser({ email: "other@example.test", password, roleId: roles.admin });
    const results = await Promise.all(
      [adminId, other.id].map((id) =>
        api().delete(`${PREFIX}/users/${id}`).set(bearer(token)).send({ version: 0 }),
      ),
    );
    expect(results.map((response) => response.status).sort()).toEqual([204, 400]);
    expect(await prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } })).toBe(1);
  });
  it("updates reusable role permissions with locking, audit and protected admin access", async () => {
    const permissions = PERMISSIONS.filter((permission) => permission !== "files:upload");
    const result = await api()
      .patch(`${PREFIX}/users/roles/${roles.admin}`)
      .set(bearer(token))
      .send({ version: 0, permissions })
      .expect(200);
    expect(result.body.version).toBe(1);
    await api()
      .patch(`${PREFIX}/users/roles/${roles.admin}`)
      .set(bearer(token))
      .send({ version: 0, permissions })
      .expect(409);
    await api()
      .patch(`${PREFIX}/users/roles/${roles.admin}`)
      .set(bearer(token))
      .send({ version: 1, permissions: [] })
      .expect(400);
    expect(
      PROTECTED_ADMIN_PERMISSIONS.every((permission) =>
        result.body.permissions.includes(permission),
      ),
    ).toBe(true);
    const me = await api().get(`${PREFIX}/auth/me`).set(bearer(token)).expect(200);
    expect(me.body.permissions).not.toContain("files:upload");
    expect(
      await prisma.auditLog.count({ where: { resource: "role", resourceId: roles.admin } }),
    ).toBe(1);
  });
  it("no longer exposes removed business and public-content endpoints", async () => {
    for (const path of [
      "/cases",
      "/clients",
      "/advisory-works",
      "/calendar",
      "/website/news",
      "/website/team",
      "/website/settings",
    ])
      await api().get(`${PREFIX}${path}`).set(bearer(token)).expect(404);
  });
});
