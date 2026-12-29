import type { Request } from "express";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "invite"
  | "login"
  | "logout"
  | "accept-invite";

export type AuditInput = {
  action: AuditAction;

  resource: string;
  resourceId?: string | null;

  meta?: Record<string, unknown>;
};

export function auditFromRequest(req: Request) {
  return (input: AuditInput) =>
    writeAudit({ ...input, actorId: req.auth?.userId ?? null, ip: req.ip ?? null });
}

export async function writeAudit(
  input: AuditInput & { actorId?: string | null; ip?: string | null },
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        meta: input.meta ? (input.meta as object) : undefined,
        ip: input.ip ?? null,
      },
    });
  } catch (error) {
    logger.error({ err: error, audit: input }, "Audit write failed");
  }
}

export function changedFields<T extends Record<string, unknown>>(
  before: T,
  after: T,
  ignore: string[] = ["updatedAt", "version"],
): Record<string, { from: unknown; to: unknown }> {
  const diff: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(after)) {
    if (ignore.includes(key)) continue;
    if (before[key] !== after[key]) diff[key] = { from: before[key], to: after[key] };
  }
  return diff;
}
