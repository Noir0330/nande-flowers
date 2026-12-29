"use client";

import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api/apiClient";

export function usePasswordRecoveryScreen(mode: "request" | "confirm") {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const token = params.get("token") ?? "";
  const request = useMutation({
    mutationFn: () => api.post<{ message: string }>("/auth/password-reset/request", { email }),
  });
  const confirm = useMutation({
    mutationFn: () => api.post<void>("/auth/password-reset/confirm", { token, password }),
  });
  const submit = () => (mode === "request" ? request.mutate() : confirm.mutate());
  return {
    email,
    setEmail,
    password,
    setPassword,
    token,
    submit,
    pending: request.isPending || confirm.isPending,
    success: request.isSuccess || confirm.isSuccess,
    error: request.error || confirm.error,
  };
}
