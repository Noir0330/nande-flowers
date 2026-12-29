"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { users } from "@/api/generated/contracts";
import { sessionKeys } from "@/features/auth/hooks/useSession";
import {
  createUser,
  deleteUser,
  getUserAdminOptions,
  listUsers,
  updateRoleSettings,
  updateUser,
} from "../api";

export const userAdminKeys = {
  all: ["admin-users"] as const,
  list: (query: users.UserListQuery) => ["admin-users", "list", query] as const,
  options: ["admin-users", "options"] as const,
};

export function useAdminUsers(query: users.UserListQuery, enabled = true) {
  return useQuery({
    queryKey: userAdminKeys.list(query),
    queryFn: () => listUsers(query),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useUserAdminOptions() {
  return useQuery({ queryKey: userAdminKeys.options, queryFn: getUserAdminOptions });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userAdminKeys.all });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userAdminKeys.all });
      await queryClient.invalidateQueries({ queryKey: sessionKeys.me });
    },
  });
}

export function useUpdateRoleSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateRoleSettings,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userAdminKeys.options }),
        queryClient.invalidateQueries({ queryKey: sessionKeys.me }),
      ]);
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteUser,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userAdminKeys.all }),
  });
}
