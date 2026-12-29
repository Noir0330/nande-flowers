// Generated from backend/packages/contracts/src. Do not edit by hand.
// Regenerate with: cd backend && pnpm gen:contracts
import { z } from "zod";
import { phoneSchema } from "./auth";
import { optimizedAvatarKeySchema } from "./files";
import { PERMISSIONS, type Permission } from "./permissions";

export const roleSettingsUpdateSchema = z
  .object({
    version: z.number().int().nonnegative(),
    permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
  })
  .superRefine((value, context) => {
    if (new Set(value.permissions).size !== value.permissions.length) {
      context.addIssue({
        code: "custom",
        path: ["permissions"],
        message: "Permissions must be unique",
      });
    }
    for (const permission of ["users:create", "users:update", "roles:manage"] as const) {
      if (value.permissions.includes(permission) && !value.permissions.includes("users:read")) {
        context.addIssue({
          code: "custom",
          path: ["permissions"],
          message: `users:read is required with ${permission}`,
        });
      }
    }
  });
export type RoleSettingsUpdateInput = z.infer<typeof roleSettingsUpdateSchema>;
export type RoleSettings = { id: string; name: string; version: number; permissions: Permission[] };
export const userStatusSchema = z.enum(["ACTIVE", "DISABLED"]);
const userEmailSchema = z.string().trim().toLowerCase().pipe(z.email());
const userNameSchema = z.string().trim().min(1).max(100);
const userPasswordSchema = z.string().min(5).max(128);
const userRegistrationNumberSchema = z
  .string()
  .trim()
  .transform((value) => value.toLocaleUpperCase("mn-MN"))
  .pipe(z.string().regex(/^(?:(?=\p{Script=Cyrillic})\p{L}){2}[0-9]{8}$/u));
export const userCreateSchema = z.object({
  email: userEmailSchema,
  name: userNameSchema,
  phone: phoneSchema.nullable().optional(),
  registrationNumber: userRegistrationNumberSchema.nullable().optional(),
  password: userPasswordSchema,
  status: userStatusSchema.default("ACTIVE"),
  roleId: z.uuid(),
  branchId: z.uuid().nullable(),
});
export const userUpdateSchema = z
  .object({
    version: z.number().int().nonnegative(),
    email: userEmailSchema.optional(),
    name: userNameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    registrationNumber: userRegistrationNumberSchema.nullable().optional(),
    avatarKey: optimizedAvatarKeySchema.nullable().optional(),
    password: userPasswordSchema.optional(),
    status: userStatusSchema.optional(),
    roleId: z.uuid().optional(),
    branchId: z.uuid().nullable().optional(),
  })
  .refine(
    (value) => Object.entries(value).some(([key, item]) => key !== "version" && item !== undefined),
    {
      message: "At least one user field is required",
    },
  );
export const userDeleteSchema = z.object({ version: z.number().int().nonnegative() });
export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().min(1).max(120).optional(),
  roleId: z.uuid().optional(),
  branchId: z.uuid().optional(),
  status: userStatusSchema.optional(),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
export type UserStatus = z.infer<typeof userStatusSchema>;
export type AdminUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  registrationNumber: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  version: number;
  lastLoginAt: string | null;
  createdAt: string;
  role: { id: string; name: string };
  branch: { id: string; name: string } | null;
};
export type AdminUserListResult = {
  items: AdminUser[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
export type UserAdminOptions = {
  roles: RoleSettings[];
  branches: Array<{ id: string; name: string }>;
};
