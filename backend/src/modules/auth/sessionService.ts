import { randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

// Database sessions survive API restarts and permit more than one instance.

export type SessionContext = {
  key: string;
  userId: string;
};

export async function createSession(input: {
  userId: string;
  userAgent?: string;
  ip?: string;
}): Promise<SessionContext> {
  const key = randomBytes(32).toString("base64url");

  await prisma.session.create({
    data: {
      key,
      userId: input.userId,
      expiresAt: new Date(Date.now() + env.SESSION_TTL_SECONDS * 1000),
      userAgent: input.userAgent,
      ip: input.ip,
    },
  });

  return { key, userId: input.userId };
}

export async function getSession(key: string): Promise<SessionContext | null> {
  const session = await prisma.session.findUnique({
    where: { key },
    select: { key: true, userId: true, expiresAt: true },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await destroySession(key);
    return null;
  }

  return { key: session.key, userId: session.userId };
}

export async function destroySession(key: string): Promise<void> {
  await prisma.session.deleteMany({ where: { key } });
  await prisma.refreshToken.updateMany({
    where: { sessionKey: key, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function cleanupExpiredSessions(): Promise<number> {
  const { count } = await prisma.session.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  return count;
}
