import type { users } from "@/api/generated/contracts";
import { api, apiRequest } from "@/lib/api/apiClient";

export const listUsers = (query: users.UserListQuery) =>
  api.get<users.AdminUserListResult>("/users", { query });

export const getUserAdminOptions = () => api.get<users.UserAdminOptions>("/users/options");

export const createUser = (input: users.UserCreateInput) =>
  api.post<users.AdminUser>("/users", input);

export const updateUser = ({ id, input }: { id: string; input: users.UserUpdateInput }) =>
  api.patch<users.AdminUser>(`/users/${id}`, input);

export const updateRoleSettings = ({
  id,
  input,
}: {
  id: string;
  input: users.RoleSettingsUpdateInput;
}) => api.patch<users.RoleSettings>(`/users/roles/${id}`, input);

export const deleteUser = ({ id, version }: { id: string; version: number }) =>
  apiRequest<void>(`/users/${id}`, { method: "DELETE", body: { version } });
