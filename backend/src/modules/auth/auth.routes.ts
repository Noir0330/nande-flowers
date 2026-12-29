import { auth as authContract } from "@starter/contracts";
import { type CookieOptions, Router } from "express";
import { asyncHandler } from "@/lib/asyncHandler";
import { env } from "@/lib/env";
import { unauthorized } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE } from "@/middlewares/currentUser";
import {
  passwordResetConfirmRateLimit,
  passwordResetRequestRateLimit,
  refreshRateLimit,
} from "@/middlewares/rateLimit";
import { requireAuth, requirePermission } from "@/middlewares/requirePermission";
import { auditFromRequest, writeAudit } from "@/modules/audit/writeAudit";
import { confirmPasswordReset, requestPasswordReset } from "./passwordRecoveryService";
import { verifyPassword } from "./passwordService";
import { getCurrentProfile, updateCurrentProfile } from "./profileService";
import { refreshTokenStore } from "./refreshTokenStore";
import { createSession, destroySession } from "./sessionService";
import { issueTokenPair, RefreshTokenError, rotateRefreshToken } from "./tokenService";

export const authRouter: Router = Router();

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  // Web and API share one origin behind Nginx.
  sameSite: "lax",
  maxAge: env.SESSION_TTL_SECONDS * 1000,
  path: "/",
});

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = authContract.loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        passwordHash: true,
        status: true,
        deletedAt: true,
      },
    });

    if (!user?.passwordHash || user.deletedAt || user.status === "DISABLED") {
      throw unauthorized("Invalid email or password");
    }

    if (!(await verifyPassword(password, user.passwordHash))) {
      throw unauthorized("Invalid email or password");
    }

    const session = await createSession({
      userId: user.id,
      userAgent: req.header("user-agent") ?? undefined,
      ip: req.ip,
    });

    const pair = await issueTokenPair(refreshTokenStore, {
      userId: user.id,
      sessionKey: session.key,
    });

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    await writeAudit({
      action: "login",
      resource: "user",
      resourceId: user.id,
      actorId: user.id,
      ip: req.ip ?? null,
    });

    res.cookie(SESSION_COOKIE, session.key, cookieOptions());
    res.json(pair);
  }),
);

authRouter.post(
  "/refresh",
  refreshRateLimit,
  asyncHandler(async (req, res) => {
    const { refreshToken } = authContract.refreshSchema.parse(req.body);

    try {
      res.json(await rotateRefreshToken(refreshTokenStore, refreshToken));
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        throw unauthorized("Please sign in again");
      }
      throw error;
    }
  }),
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const key = req.auth?.sessionKey ?? req.cookies?.[SESSION_COOKIE];
    if (typeof key === "string" && key) await destroySession(key);

    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.status(204).end();
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth;
    if (!auth) throw unauthorized();

    const user = await getCurrentProfile(auth.userId);

    const body: authContract.Me = {
      user,
      role: auth.role,
      branch: auth.branch,
      permissions: [...auth.permissions],
    };

    res.json(body);
  }),
);

authRouter.patch(
  "/me",
  requirePermission("admin:access"),
  asyncHandler(async (req, res) => {
    const auth = req.auth;
    if (!auth) throw unauthorized();
    const input = authContract.profileUpdateSchema.parse(req.body);
    const user = await updateCurrentProfile(auth.userId, input);
    await auditFromRequest(req)({
      action: "update",
      resource: "user-profile",
      resourceId: auth.userId,
      meta: {
        changed: [
          ...(input.name !== undefined ? ["name"] : []),
          ...(input.email !== undefined ? ["email"] : []),
          ...(input.phone !== undefined ? ["phone"] : []),
          ...(input.avatarKey !== undefined ? ["avatar"] : []),
        ],
      },
    });
    const body: authContract.Me = {
      user,
      role: auth.role,
      branch: auth.branch,
      permissions: [...auth.permissions],
    };
    res.json(body);
  }),
);

authRouter.post(
  "/password-reset/request",
  passwordResetRequestRateLimit,
  asyncHandler(async (req, res) => {
    const { email } = authContract.requestPasswordResetSchema.parse(req.body);
    await requestPasswordReset(email);
    res.status(202).json({
      message:
        "If the account exists, check your email for a reset link. A previously sent link remains valid for 30 minutes from its original request; no new email is sent while it is valid.",
    });
  }),
);

authRouter.post(
  "/password-reset/confirm",
  passwordResetConfirmRateLimit,
  asyncHandler(async (req, res) => {
    const { token, password } = authContract.resetPasswordSchema.parse(req.body);
    const userId = await confirmPasswordReset(token, password);
    await writeAudit({
      action: "update",
      resource: "user",
      resourceId: userId,
      meta: { changed: "password" },
      ip: req.ip ?? null,
    });
    res.status(204).end();
  }),
);
