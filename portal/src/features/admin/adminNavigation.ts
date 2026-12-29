import type { Permission } from "@/api/generated/contracts";
export function getAdminHomePath(permissions: readonly Permission[]) {
  return permissions.includes("users:read") ? "/admin/users" : "/admin/profile";
}
