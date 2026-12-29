import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "@/lib/env";
import { errorHandler } from "@/lib/errors";
import { httpLogger } from "@/lib/logger";
import { currentUser } from "@/middlewares/currentUser";
import { routes } from "@/routes";

export const PREFIX_ROUTE = "/api/v1";

export function createServer(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // The API does not serve HTML; the portal owns its content security policy.
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));

  app.use(httpLogger);

  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));

  // Allow the largest supported JSON requests without accepting unlimited bodies.
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true, limit: "5mb" }));
  app.use(cookieParser());

  app.use(currentUser);

  app.use(PREFIX_ROUTE, routes);

  app.use(errorHandler);

  return app;
}
