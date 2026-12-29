import type { NextFunction, Request, RequestHandler, Response } from "express";

// Forward rejected route promises to the shared Express error handler.
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
