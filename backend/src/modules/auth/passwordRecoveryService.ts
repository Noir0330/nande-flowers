import { createHash, randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { unauthorized } from "@/lib/errors";
import { sendMail } from "@/lib/mail/mailer";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "./passwordService";

export async function requestPasswordReset(email: string): Promise<void> {
  const issued = await prisma.$transaction(async (tx) => {
    const account = await tx.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    });
    if (!account) return null;

    // Serialize issuance and redemption for this account across API instances.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${account.id} FOR UPDATE`;
    const user = await tx.user.findFirst({
      where: {
        id: account.id,
        email: email.toLowerCase(),
        status: "ACTIVE",
        deletedAt: null,
        passwordHash: { not: null },
      },
      select: { id: true, email: true },
    });
    if (!user) return null;

    const now = new Date();
    const active = await tx.passwordResetToken.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: now } },
      select: { id: true },
    });
    if (active) return null;

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await tx.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(now.getTime() + 30 * 60_000) },
    });
    return { email: user.email, token, tokenHash };
  });
  if (!issued) return;

  const url = `${env.APP_URL}/auth/reset-password?token=${encodeURIComponent(issued.token)}`;
  try {
    // Keep SMTP outside the transaction so network delays cannot hold database locks.
    await sendMail({
      to: issued.email,
      subject: "Admin Starter — reset password",
      text: `Use this one-time link within 30 minutes: ${url}`,
      html: `<p>Use this one-time link within 30 minutes:</p><p><a href="${url}">Reset password</a></p>`,
    });
  } catch {
    // Allow a retry when delivery failed, without changing the public response.
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash: issued.tokenHash } });
  }
}

export async function confirmPasswordReset(token: string, password: string): Promise<string> {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const hash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const owner = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });
    if (!owner) throw unauthorized("Invalid or expired reset link");

    // Take the same lock as issuance before claiming any token, including legacy links.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${owner.userId} FOR UPDATE`;
    const reset = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
    const now = new Date();
    if (!reset || reset.usedAt || reset.expiresAt <= now)
      throw unauthorized("Invalid or expired reset link");
    const result = await tx.passwordResetToken.updateMany({
      where: { id: reset.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (!result.count) throw unauthorized("Reset link was already used");
    const updated = await tx.user.updateMany({
      where: {
        id: reset.userId,
        status: "ACTIVE",
        deletedAt: null,
        passwordHash: { not: null },
      },
      data: { passwordHash: hash },
    });
    if (!updated.count) throw unauthorized("Invalid or expired reset link");
    await tx.passwordResetToken.updateMany({
      where: { userId: reset.userId, usedAt: null },
      data: { usedAt: now },
    });
    await tx.session.deleteMany({ where: { userId: reset.userId } });
    await tx.refreshToken.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return reset.userId;
  });
}
