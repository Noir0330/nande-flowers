import type { NextFunction, Request, Response } from "express";
import { logger } from "@/lib/logger";
import { resolveAuthContext } from "@/modules/auth/authContext";
import { getSession } from "@/modules/auth/sessionService";
import { verifyAccessToken } from "@/modules/auth/tokenService";

export const SESSION_COOKIE = "sid";

// Browser requests use the session cookie; API clients may use a bearer token.
// Missing authentication is handled by requireAuth and requirePermission.

function getBearerToken(req: Request): string | null {
  const header = req.header("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

export async function currentUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const bearer = getBearerToken(req);
    if (bearer) {
      const payload = verifyAccessToken(bearer);
      if (payload) {
        const session = await getSession(payload.sessionKey);
        if (session) {
          req.auth =
            (await resolveAuthContext({
              userId: payload.sub,
              sessionKey: payload.sessionKey,
            })) ?? undefined;
        }
      }
      return next();
    }

    const cookieKey = req.cookies?.[SESSION_COOKIE];
    if (typeof cookieKey === "string" && cookieKey) {
      const session = await getSession(cookieKey);
      if (session) {
        req.auth =
          (await resolveAuthContext({
            userId: session.userId,
            sessionKey: session.key,
          })) ?? undefined;
      }
    }

    next();
  } catch (error) {
    // Treat a failed identity lookup as unauthenticated.
    logger.error({ err: error }, "currentUser middleware error");
    next();
  }
}
