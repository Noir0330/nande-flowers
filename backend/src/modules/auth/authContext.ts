import { isPermission, type Permission } from "@starter/contracts";
import { prisma } from "@/lib/prisma";
export type AuthContext = {
  userId: string;
  sessionKey: string;
  role: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
  permissions: readonly Permission[];
};
/** Read stored permissions for each request; new roles need no job-title policy. */
export async function resolveAuthContext(input: {
  userId: string;
  sessionKey: string;
}): Promise<AuthContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
      role: { select: { id: true, name: true, permissions: true } },
      branch: { select: { id: true, name: true } },
    },
  });
  if (!user || user.deletedAt || user.status !== "ACTIVE") return null;
  return {
    userId: user.id,
    sessionKey: input.sessionKey,
    role: user.role ? { id: user.role.id, name: user.role.name } : null,
    branch: user.branch,
    permissions: (user.role?.permissions ?? []).filter(isPermission),
  };
}
