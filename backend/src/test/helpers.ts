import { SYSTEM_ROLES } from "@starter/contracts";
import request from "supertest";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/modules/auth/passwordService";
import { createServer } from "@/server";
export const PREFIX = "/api/v1";
export const api = () => request(createServer());
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
export async function resetDatabase() {
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (database.pathname !== "/starter_test")
    throw new Error("Tests require the isolated starter_test database");
  await prisma.auditLog.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.role.deleteMany();
}
export async function seedRoles() {
  const admin = await prisma.role.create({
    data: { name: "admin", permissions: [...SYSTEM_ROLES.admin.permissions], isSystem: true },
  });
  // A test fixture, never seeded into the application.
  const viewer = await prisma.role.create({ data: { name: "test_viewer", permissions: [] } });
  return { admin: admin.id, viewer: viewer.id };
}
export async function createUser(input: {
  email: string;
  password: string;
  roleId?: string;
  branchId?: string;
  name?: string;
}) {
  return prisma.user.create({
    data: {
      email: input.email,
      name: input.name ?? input.email,
      passwordHash: await hashPassword(input.password),
      status: "ACTIVE",
      roleId: input.roleId,
      branchId: input.branchId,
    },
  });
}
export async function login(email: string, password: string) {
  const response = await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(200);
  return response.body.accessToken as string;
}
