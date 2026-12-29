import { users as contract } from "@starter/contracts";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "@/lib/asyncHandler";
import { unauthorized } from "@/lib/errors";
import { requirePermission } from "@/middlewares/requirePermission";
import { auditFromRequest } from "@/modules/audit/writeAudit";
import {
  createUser,
  deleteUser,
  getUserAdminOptions,
  listUsers,
  updateRoleSettings,
  updateUser,
} from "./userService";

const idSchema = z.object({ id: z.uuid() });
export const usersRouter: Router = Router();

function authFromRequest(req: Parameters<typeof auditFromRequest>[0]) {
  if (!req.auth) throw unauthorized();
  return req.auth;
}

usersRouter.get(
  "/options",
  requirePermission("users:read"),
  asyncHandler(async (req, res) => {
    res.json(await getUserAdminOptions(authFromRequest(req)));
  }),
);

usersRouter.patch(
  "/roles/:id",
  requirePermission("roles:manage"),
  asyncHandler(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const input = contract.roleSettingsUpdateSchema.parse(req.body);
    const role = await updateRoleSettings(authFromRequest(req), id, input);
    await auditFromRequest(req)({
      action: "update",
      resource: "role",
      resourceId: id,
      meta: {
        changed: ["permissions"],
        version: role.version,
      },
    });
    res.json(role);
  }),
);

usersRouter.get(
  "/",
  requirePermission("users:read"),
  asyncHandler(async (req, res) => {
    const query = contract.userListQuerySchema.parse(req.query);
    res.json(await listUsers(authFromRequest(req), query));
  }),
);

usersRouter.post(
  "/",
  requirePermission("users:create"),
  asyncHandler(async (req, res) => {
    const input = contract.userCreateSchema.parse(req.body);
    const user = await createUser(authFromRequest(req), input);
    await auditFromRequest(req)({
      action: "create",
      resource: "admin-user",
      resourceId: user.id,
      meta: {
        email: user.email,
        status: user.status,
        role: user.role.name,
        branch: user.branch?.name ?? null,
      },
    });
    res.status(201).json(user);
  }),
);

usersRouter.patch(
  "/:id",
  requirePermission("users:update"),
  asyncHandler(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const input = contract.userUpdateSchema.parse(req.body);
    const user = await updateUser(authFromRequest(req), id, input);
    await auditFromRequest(req)({
      action: "update",
      resource: "admin-user",
      resourceId: id,
      meta: {
        changed: [
          ...(input.email !== undefined ? ["email"] : []),
          ...(input.name !== undefined ? ["name"] : []),
          ...(input.phone !== undefined ? ["phone"] : []),
          ...(input.avatarKey !== undefined ? ["avatar"] : []),
          ...(input.status !== undefined ? ["status"] : []),
          ...(input.password !== undefined ? ["password"] : []),
          ...(input.roleId !== undefined ? ["role"] : []),
          ...(input.branchId !== undefined ? ["branch"] : []),
        ],
      },
    });
    res.json(user);
  }),
);

usersRouter.delete(
  "/:id",
  requirePermission("users:update"),
  asyncHandler(async (req, res) => {
    const { id } = idSchema.parse(req.params);
    const { version } = contract.userDeleteSchema.parse(req.body);
    const user = await deleteUser(authFromRequest(req), id, version);
    await auditFromRequest(req)({
      action: "delete",
      resource: "admin-user",
      resourceId: id,
      meta: { email: user.email },
    });
    res.status(204).end();
  }),
);
