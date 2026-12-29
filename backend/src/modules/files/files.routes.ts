import { files as filesContract } from "@starter/contracts";
import { Router } from "express";
import { asyncHandler } from "@/lib/asyncHandler";
import { badRequest, forbidden, unauthorized } from "@/lib/errors";
import { presignUpload } from "@/lib/storage/s3";
import { requirePermission } from "@/middlewares/requirePermission";
import type { AuthContext } from "@/modules/auth/authContext";
import { assertUserManageable } from "@/modules/users/userService";
import { completeUpload } from "./imageUploadService";

export const filesRouter: Router = Router();

async function resolveUploadOwner(
  input: filesContract.PresignUploadInput | filesContract.CompleteUploadInput,
  auth: AuthContext,
): Promise<string> {
  if (input.scope !== "avatar") {
    if (input.ownerId) throw badRequest("Upload owner is supported only for avatars");
    return auth.userId;
  }

  const ownerId = input.ownerId ?? auth.userId;
  if (ownerId !== auth.userId) {
    if (!auth.permissions.includes("users:update")) throw forbidden();
    await assertUserManageable(auth, ownerId);
  }
  return ownerId;
}

filesRouter.post(
  "/presign",
  requirePermission("files:upload"),
  asyncHandler(async (req, res) => {
    const input = filesContract.presignUploadSchema.parse(req.body);
    const auth = req.auth;
    if (!auth) throw unauthorized();
    res.json(await presignUpload(input, await resolveUploadOwner(input, auth)));
  }),
);

filesRouter.post(
  "/complete",
  requirePermission("files:upload"),
  asyncHandler(async (req, res) => {
    const input = filesContract.completeUploadSchema.parse(req.body);
    const auth = req.auth;
    if (!auth) throw unauthorized();
    res.json(await completeUpload(input, await resolveUploadOwner(input, auth)));
  }),
);
