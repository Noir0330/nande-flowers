"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateProfile } from "../api";
import { sessionKeys } from "./useSession";

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (session) => queryClient.setQueryData(sessionKeys.me, session),
  });
}
