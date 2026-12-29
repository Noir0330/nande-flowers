// Generated from backend/packages/contracts/src. Do not edit by hand.
// Regenerate with: cd backend && pnpm gen:contracts
export const PERMISSIONS = [
  "admin:access",
  "roles:manage",
  "branches:manage",
  "files:upload",
  "users:read",
  "users:create",
  "users:update",
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}
export const SYSTEM_ROLE_NAMES = ["admin"] as const;
export type SystemRoleName = (typeof SYSTEM_ROLE_NAMES)[number];
export const SYSTEM_ROLES = { admin: { permissions: [...PERMISSIONS] } } as const;
// Keep an administrator able to manage access. Other roles can be added later.
export const PROTECTED_ADMIN_PERMISSIONS: readonly Permission[] = [
  "admin:access",
  "roles:manage",
  "users:read",
  "users:update",
];
