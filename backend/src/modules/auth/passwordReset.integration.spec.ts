import { createHash, randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mail/mailer", () => ({ sendMail: vi.fn() }));

import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail/mailer";
import { prisma } from "@/lib/prisma";
import { api, bearer, createUser, PREFIX, resetDatabase, seedRoles } from "@/test/helpers";

const email = "reset@example.test";
const password = "OriginalPassword123!";
const newPassword = "ReplacementPassword123!";
const requestPath = `${PREFIX}/auth/password-reset/request`;
const confirmPath = `${PREFIX}/auth/password-reset/confirm`;
const mail = vi.mocked(sendMail);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

async function requestReset() {
  const response = await api().post(requestPath).send({ email }).expect(202);
  const message = mail.mock.calls.at(-1)?.[0];
  expect(message).toBeDefined();
  const url = new URL(message?.text.split(" ").at(-1) ?? "");
  return { response, message, url, token: url.searchParams.get("token") ?? "" };
}

describe("Password recovery email", () => {
  let userId: string;

  beforeEach(async () => {
    await resetDatabase();
    mail.mockReset().mockResolvedValue(undefined);
    const roles = await seedRoles();
    const user = await createUser({ email, password, roleId: roles.admin });
    userId = user.id;
  });

  it("emails a 30-minute link and stores only its hash without requiring login", async () => {
    const { response, message, url, token } = await requestReset();
    expect(message?.to).toBe(email);
    expect(url.origin).toBe(new URL(env.APP_URL).origin);
    expect(url.pathname).toBe("/auth/reset-password");
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(JSON.stringify(response.body)).not.toContain(token);
    const stored = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: digest(token) },
    });
    expect(stored.userId).toBe(userId);
    expect(stored.usedAt).toBeNull();
    expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBeGreaterThan(29 * 60_000);
    expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBeLessThanOrEqual(
      30 * 60_000,
    );
  });

  it.each(["unknown", "disabled", "deleted", "passwordless"] as const)(
    "returns the same response without sending mail for an %s account",
    async (kind) => {
      const { response } = await requestReset();
      await prisma.passwordResetToken.deleteMany();
      mail.mockClear();
      if (kind === "disabled")
        await prisma.user.update({ where: { id: userId }, data: { status: "DISABLED" } });
      if (kind === "deleted")
        await prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
      if (kind === "passwordless")
        await prisma.user.update({ where: { id: userId }, data: { passwordHash: null } });
      const result = await api()
        .post(requestPath)
        .send({ email: kind === "unknown" ? "unknown@example.test" : email })
        .expect(202);
      expect(result.body).toEqual(response.body);
      expect(mail).not.toHaveBeenCalled();
      expect(await prisma.passwordResetToken.count()).toBe(0);
    },
  );

  it("keeps an existing link without resending mail or extending its expiry", async () => {
    const { token, response } = await requestReset();
    const before = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: digest(token) },
    });
    const duplicate = await api()
      .post(requestPath)
      .send({ email: email.toUpperCase() })
      .expect(202);
    expect(duplicate.body).toEqual(response.body);
    expect(mail).toHaveBeenCalledTimes(1);
    expect(await prisma.passwordResetToken.findMany()).toEqual([before]);
    await api().post(confirmPath).send({ token, password: newPassword }).expect(204);
  });

  it("issues only one link for concurrent requests while the first email is pending", async () => {
    let releaseMail = () => {};
    const pendingMail = new Promise<void>((resolve) => {
      releaseMail = resolve;
    });
    let startedMail = () => {};
    const mailStarted = new Promise<void>((resolve) => {
      startedMail = resolve;
    });
    mail.mockImplementationOnce(async () => {
      startedMail();
      await pendingMail;
    });
    const first = api()
      .post(requestPath)
      .send({ email })
      .expect(202)
      .then((result) => result);
    try {
      await mailStarted;
      const duplicates = await Promise.all(
        Array.from({ length: 4 }, () => api().post(requestPath).send({ email }).expect(202)),
      );
      expect(mail).toHaveBeenCalledTimes(1);
      expect(await prisma.passwordResetToken.count()).toBe(1);
      expect(duplicates.every((result) => result.body.message === duplicates[0].body.message)).toBe(
        true,
      );
    } finally {
      releaseMail();
      await first;
    }
  });

  it("allows a new link after the previous link expires", async () => {
    const { token } = await requestReset();
    await prisma.passwordResetToken.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    const next = await requestReset();
    expect(next.token).not.toBe(token);
    expect(mail).toHaveBeenCalledTimes(2);
    await api().post(confirmPath).send({ token, password: newPassword }).expect(401);
    await api().post(confirmPath).send({ token: next.token, password: newPassword }).expect(204);
  });

  it("keeps the generic response and allows retrying when SMTP fails", async () => {
    mail.mockRejectedValueOnce(new Error("fixture SMTP failure"));
    const result = await api().post(requestPath).send({ email }).expect(202);
    expect(await prisma.passwordResetToken.count()).toBe(0);
    const retry = await requestReset();
    expect(result.body).toEqual(retry.response.body);
    expect(mail).toHaveBeenCalledTimes(2);
    expect(await prisma.passwordResetToken.count()).toBe(1);
    await api().post(confirmPath).send({ token: retry.token, password: newPassword }).expect(204);
  });

  it("changes the password once, invalidates other links and revokes existing sessions", async () => {
    const signedIn = await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(200);
    const first = await requestReset();
    // Older deployments could issue several outstanding links for the same account.
    const legacyToken = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: digest(legacyToken),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    await api().post(confirmPath).send({ token: first.token, password: newPassword }).expect(204);
    await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(401);
    await api().post(`${PREFIX}/auth/login`).send({ email, password: newPassword }).expect(200);
    await api().get(`${PREFIX}/auth/me`).set(bearer(signedIn.body.accessToken)).expect(401);
    await api()
      .post(`${PREFIX}/auth/refresh`)
      .send({ refreshToken: signedIn.body.refreshToken })
      .expect(401);
    for (const token of [first.token, legacyToken]) {
      await api().post(confirmPath).send({ token, password: newPassword }).expect(401);
    }
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: "update", resource: "user", resourceId: userId },
    });
    expect(audit.meta).toEqual({ changed: "password" });
    expect(JSON.stringify(audit)).not.toContain(first.token);
    expect(JSON.stringify(audit)).not.toContain(newPassword);
    const next = await requestReset();
    expect(next.token).not.toBe(first.token);
    expect(mail).toHaveBeenCalledTimes(2);
  });

  it("rejects expired and unknown links without changing the password", async () => {
    const { token } = await requestReset();
    await prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    for (const invalidToken of [token, "x".repeat(43)]) {
      await api()
        .post(confirmPath)
        .send({ token: invalidToken, password: newPassword })
        .expect(401);
    }
    await api().post(`${PREFIX}/auth/login`).send({ email, password }).expect(200);
  });

  it.each(["disabled", "deleted", "passwordless"] as const)(
    "rejects a previously issued link after the account becomes %s",
    async (kind) => {
      const { token } = await requestReset();
      await prisma.user.update({
        where: { id: userId },
        data:
          kind === "disabled"
            ? { status: "DISABLED" }
            : kind === "deleted"
              ? { deletedAt: new Date() }
              : { passwordHash: null },
      });
      const before = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      await api().post(confirmPath).send({ token, password: newPassword }).expect(401);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(await prisma.auditLog.count({ where: { action: "update", resourceId: userId } })).toBe(
        0,
      );
    },
  );

  it("allows only one concurrent use of a recovery link", async () => {
    const { token } = await requestReset();
    const results = await Promise.all([
      api().post(confirmPath).send({ token, password: newPassword }),
      api().post(confirmPath).send({ token, password: "AnotherPassword123!" }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([204, 401]);
  });

  it("allows only one concurrent reset even with different legacy links", async () => {
    const { token } = await requestReset();
    const legacyToken = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: digest(legacyToken),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    const results = await Promise.all([
      api().post(confirmPath).send({ token, password: newPassword }),
      api().post(confirmPath).send({ token: legacyToken, password: "AnotherPassword123!" }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([204, 401]);
    expect(await prisma.passwordResetToken.count({ where: { userId, usedAt: null } })).toBe(0);
  });

  it("validates the email, token and new password before sending or changing anything", async () => {
    await api().post(requestPath).send({ email: "not-an-email" }).expect(400);
    await api().post(confirmPath).send({ token: "short", password: newPassword }).expect(400);
    const { token } = await requestReset();
    await api().post(confirmPath).send({ token, password: "1234" }).expect(400);
    await api().post(confirmPath).send({ token, password: "12345" }).expect(204);
    await api().post(`${PREFIX}/auth/login`).send({ email, password: "12345" }).expect(200);
  });
});
