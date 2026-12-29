import {
  type users as contract,
  isPermission,
  PROTECTED_ADMIN_PERMISSIONS,
} from "@starter/contracts";
import { Prisma } from "@/generated/prisma/client";
import { badRequest, conflict, forbidden, notFound } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { deleteObject, publicObjectUrl } from "@/lib/storage/s3";
import type { AuthContext } from "@/modules/auth/authContext";
import { hashPassword } from "@/modules/auth/passwordService";

const userSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  registrationNumber: true,
  avatarKey: true,
  status: true,
  version: true,
  lastLoginAt: true,
  createdAt: true,
  roleId: true,
  branchId: true,
  role: { select: { id: true, name: true } },
  branch: { select: { id: true, name: true } },
} as const;
type UserRecord = Prisma.UserGetPayload<{ select: typeof userSelect }>;
function presentUser(user: UserRecord): contract.AdminUser {
  if (!user.role || user.status === "INVITED")
    throw badRequest("User is not an active or disabled account");
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    registrationNumber: user.registrationNumber,
    avatarUrl: user.avatarKey ? publicObjectUrl(user.avatarKey) : null,
    status: user.status,
    version: user.version,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    role: user.role,
    branch: user.branch,
  };
}
function translateDatabaseError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
    throw conflict("Email is already in use", "EMAIL_IN_USE");
  throw error;
}
async function validateAssignment(roleId: string, branchId: string | null) {
  if (!(await prisma.role.findUnique({ where: { id: roleId }, select: { id: true } })))
    throw badRequest("Invalid role", undefined, "INVALID_ROLE");
  if (
    branchId &&
    !(await prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
      select: { id: true },
    }))
  )
    throw badRequest("Invalid branch", undefined, "INVALID_BRANCH");
}
/** Uploads for another account use the same permission as editing that account. */
export async function assertUserManageable(auth: AuthContext, id: string) {
  if (!auth.permissions.includes("users:update")) throw forbidden();
  if (!(await prisma.user.findFirst({ where: { id }, select: { id: true } })))
    throw notFound("User not found");
}
export async function listUsers(
  _auth: AuthContext,
  query: contract.UserListQuery,
): Promise<contract.AdminUserListResult> {
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    roleId: { not: null },
    status: query.status ?? { in: ["ACTIVE", "DISABLED"] },
    ...(query.roleId ? { roleId: query.roleId } : {}),
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.search
      ? {
          OR: ["name", "email", "phone", "registrationNumber"].map((field) => ({
            [field]: { contains: query.search, mode: "insensitive" },
          })),
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  return {
    items: items.map(presentUser),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
export async function getUserAdminOptions(_auth: AuthContext): Promise<contract.UserAdminOptions> {
  const [roles, branches] = await Promise.all([
    prisma.role.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, version: true, permissions: true },
    }),
    prisma.branch.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    roles: roles.map((role) => ({ ...role, permissions: role.permissions.filter(isPermission) })),
    branches,
  };
}
export async function updateRoleSettings(
  _auth: AuthContext,
  id: string,
  input: contract.RoleSettingsUpdateInput,
): Promise<contract.RoleSettings> {
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) throw notFound("Role not found");
  if (
    role.isSystem &&
    PROTECTED_ADMIN_PERMISSIONS.some((permission) => !input.permissions.includes(permission))
  )
    throw badRequest(
      "Administrator access permissions cannot be removed",
      undefined,
      "PROTECTED_ROLE_PERMISSIONS",
    );
  const result = await prisma.role.updateMany({
    where: { id, version: input.version },
    data: { permissions: input.permissions, version: { increment: 1 } },
  });
  if (!result.count) throw conflict("Role changed. Refresh and retry.");
  const updated = await prisma.role.findUniqueOrThrow({
    where: { id },
    select: { id: true, name: true, version: true, permissions: true },
  });
  return { ...updated, permissions: updated.permissions.filter(isPermission) };
}
export async function createUser(_auth: AuthContext, input: contract.UserCreateInput) {
  await validateAssignment(input.roleId, input.branchId);
  try {
    const { password, ...data } = input;
    return presentUser(
      await prisma.user.create({
        data: { ...data, passwordHash: await hashPassword(password) },
        select: userSelect,
      }),
    );
  } catch (error) {
    return translateDatabaseError(error);
  }
}
/** Serialize account changes so concurrent edits cannot remove every administrator. */
async function withAccountChange<T>(
  change: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(193701, 1)`;
    const result = await change(tx);
    const administrators = await tx.user.count({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        passwordHash: { not: null },
        role: { permissions: { hasEvery: [...PROTECTED_ADMIN_PERMISSIONS] } },
      },
    });
    if (!administrators)
      throw badRequest("Keep at least one active administrator", undefined, "LAST_ADMIN");
    return result;
  });
}
export async function updateUser(_auth: AuthContext, id: string, input: contract.UserUpdateInput) {
  const current = await prisma.user.findFirst({ where: { id }, select: userSelect });
  if (!current) throw notFound("User not found");
  if (input.avatarKey && !input.avatarKey.startsWith(`avatar/${id}/`))
    throw badRequest("Invalid avatar key", undefined, "INVALID_AVATAR_KEY");
  await validateAssignment(
    input.roleId ?? current.roleId ?? "",
    input.branchId === undefined ? current.branchId : input.branchId,
  );
  const { password, version, ...fields } = input;
  const passwordHash = password === undefined ? undefined : await hashPassword(password);
  try {
    const user = await withAccountChange(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id, version, deletedAt: null },
        data: { ...fields, passwordHash, version: { increment: 1 } },
      });
      if (!result.count) throw conflict("User changed. Refresh and retry.");
      if (
        password !== undefined ||
        input.status === "DISABLED" ||
        (input.roleId !== undefined && input.roleId !== current.roleId)
      ) {
        await tx.session.deleteMany({ where: { userId: id } });
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.user.findUniqueOrThrow({ where: { id }, select: userSelect });
    });
    if (input.avatarKey !== undefined && current.avatarKey && current.avatarKey !== input.avatarKey)
      deleteObject(current.avatarKey).catch((error) =>
        logger.warn({ err: error }, "Old avatar cleanup failed"),
      );
    return presentUser(user);
  } catch (error) {
    return translateDatabaseError(error);
  }
}
export async function deleteUser(_auth: AuthContext, id: string, version: number) {
  const current = await prisma.user.findFirst({ where: { id }, select: userSelect });
  if (!current) throw notFound("User not found");
  await withAccountChange(async (tx) => {
    const now = new Date();
    const result = await tx.user.updateMany({
      where: { id, version, deletedAt: null },
      data: {
        email: `deleted-${id}@invalid.local`,
        passwordHash: null,
        status: "DISABLED",
        deletedAt: now,
        version: { increment: 1 },
      },
    });
    if (!result.count) throw conflict("User changed. Refresh and retry.");
    await tx.session.deleteMany({ where: { userId: id } });
    await tx.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: now },
    });
  });
  return presentUser(current);
}
