import { Router } from "express";
import { asyncHandler } from "@/lib/asyncHandler";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const healthRouter: Router = Router();

healthRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const startedAt = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      logger.error({ err: error }, "Health check: database unavailable");
      res.status(503).json({ ok: false, db: "down" });
      return;
    }

    res.json({ ok: true, db: "up", dbLatencyMs: Date.now() - startedAt });
  }),
);

healthRouter.get("/live", (_req, res) => {
  res.json({ ok: true });
});
