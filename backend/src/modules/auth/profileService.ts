import type { auth as contract } from "@starter/contracts";
import { Prisma } from "@/generated/prisma/client";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { deleteObject, publicObjectUrl } from "@/lib/storage/s3";

const profileSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  avatarKey: true,
  version: true,
} as const;

type ProfileRecord = Prisma.UserGetPayload<{ select: typeof profileSelect }>;

export function presentProfile(user: ProfileRecord) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    avatarUrl: user.avatarKey ? publicObjectUrl(user.avatarKey) : null,
    version: user.version,
  };
}

export async function getCurrentProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: profileSelect,
  });
  if (!user) throw notFound("User not found");
  return presentProfile(user);
}

export async function updateCurrentProfile(userId: string, input: contract.ProfileUpdateInput) {
  const current = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: profileSelect,
  });
  if (!current) throw notFound("User not found");

  if (input.avatarKey && !input.avatarKey.startsWith(`avatar/${userId}/`)) {
    throw badRequest("Invalid avatar key", undefined, "INVALID_AVATAR_KEY");
  }

  if (input.email && input.email !== current.email) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing && existing.id !== userId) {
      throw conflict("Email is already in use", "EMAIL_IN_USE");
    }
  }

  try {
    const result = await prisma.user.updateMany({
      where: { id: userId, version: input.version, deletedAt: null },
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone,
        avatarKey: input.avatarKey,
        version: { increment: 1 },
      },
    });
    if (!result.count) throw conflict("Profile changed. Refresh and retry.");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("Email is already in use", "EMAIL_IN_USE");
    }
    throw error;
  }

  if (input.avatarKey !== undefined && current.avatarKey && current.avatarKey !== input.avatarKey) {
    deleteObject(current.avatarKey).catch((error) => {
      logger.warn({ err: error, key: current.avatarKey }, "Old profile avatar cleanup failed");
    });
  }

  const updated = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: profileSelect,
  });
  return presentProfile(updated);
}
