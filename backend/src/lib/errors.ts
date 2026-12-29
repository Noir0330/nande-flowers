import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "./logger";

export class HttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(status: number, message: string, options?: { code?: string; details?: unknown }) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
  }
}

export const badRequest = (message: string, details?: unknown, code = "BAD_REQUEST") =>
  new HttpError(400, message, { code, details });
export const unauthorized = (message = "Authentication required") =>
  new HttpError(401, message, { code: "UNAUTHORIZED" });
export const forbidden = (message = "Permission denied") =>
  new HttpError(403, message, { code: "FORBIDDEN" });
export const notFound = (message = "Not found", code = "NOT_FOUND") =>
  new HttpError(404, message, { code });

export const conflict = (message: string, code = "CONFLICT", details?: unknown) =>
  new HttpError(409, message, { code, details });

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Invalid request data",
      code: "VALIDATION_ERROR",
      details: error.issues,
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({
      message: error.message,
      code: error.code,
      details: error.details,
    });
    return;
  }

  const requestId = res.getHeader("x-request-id");
  logger.error({ err: error, requestId }, "Unhandled error");

  res.status(500).json({
    message: "Internal server error",
    code: "INTERNAL_ERROR",
    ...(requestId ? { requestId } : {}),
  });
}
