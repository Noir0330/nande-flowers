import rateLimit from "express-rate-limit";
import { env } from "@/lib/env";

// The default rate limit store is process-local. This deployment runs one API instance.

const isTest = env.NODE_ENV === "test";

function createPasswordRecoveryRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isTest ? 1_000 : 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        message: "Too many attempts. Please try again later.",
        code: "TOO_MANY_REQUESTS",
      });
    },
  });
}

// Repeated email requests must not consume the budget for using an existing link.
export const passwordResetRequestRateLimit = createPasswordRecoveryRateLimit();
export const passwordResetConfirmRateLimit = createPasswordRecoveryRateLimit();

/** Limit token refresh attempts. */
export const refreshRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1_000 : 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      message: "Too many attempts. Please try again later.",
      code: "TOO_MANY_REQUESTS",
    });
  },
});
