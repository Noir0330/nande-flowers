"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { auth as authContract } from "@/api/generated/contracts";
import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { AdminLocaleSelect } from "@/features/admin/components/AdminLocaleSelect";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { useLogin } from "../hooks/useLogin";
import { useSession } from "../hooks/useSession";

const copy = {
  mn: {
    title: "Админ нэвтрэх",
    subtitle: "Admin Starterийн удирдлагын хэсэг",
    email: "Имэйл",
    password: "Нууц үг",
    submit: "Нэвтрэх",
    pending: "Нэвтэрч байна…",
    forgot: "Нууц үгээ мартсан уу?",
    error: "Нэвтрэх боломжгүй байна",
    language: "Хэл",
    showPassword: "Нууц үгийг харуулах",
    hidePassword: "Нууц үгийг нуух",
  },
  en: {
    title: "Admin login",
    subtitle: "Admin Starter administration",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    pending: "Signing in…",
    forgot: "Forgot password?",
    error: "Could not sign in",
    language: "Language",
    showPassword: "Show password",
    hidePassword: "Hide password",
  },
  zh: {
    title: "管理员登录",
    subtitle: "Admin Starter 管理后台",
    email: "电子邮箱",
    password: "密码",
    submit: "登录",
    pending: "正在登录…",
    forgot: "忘记密码？",
    error: "无法登录",
    language: "语言",
    showPassword: "显示密码",
    hidePassword: "隐藏密码",
  },
} as const;

type LoginValues = authContract.LoginInput;

export function LoginForm() {
  const { errorMessage } = useAdminErrors();
  const login = useLogin();
  const { isAuthenticated } = useSession();
  const { locale } = useLocale();
  const t = copy[locale];

  useEffect(() => {
    if (isAuthenticated) window.location.replace("/admin");
  }, [isAuthenticated]);

  const form = useForm<LoginValues>({
    resolver: zodResolver(authContract.loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    if (login.isPending) return;
    try {
      await login.mutateAsync(values);
      window.location.replace("/admin");
    } catch (error) {
      toast.error(errorMessage(error, t.error));
    }
  });

  return (
    <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-none ring-0">
      <CardHeader className="gap-2 px-6 pt-8 pb-6 sm:px-9 sm:pt-10">
        <h1 className="starter-section-title">{t.title}</h1>
        <CardDescription className="leading-6">{t.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-8 sm:px-9 sm:pb-10">
        <FormProvider {...form}>
          <form onSubmit={onSubmit} method="post" noValidate autoComplete="on">
            <FieldGroup className="gap-4">
              <TextField<LoginValues>
                name="email"
                label={t.email}
                type="email"
                inputMode="email"
                enterKeyHint="next"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                placeholder="name@example.com"
                className="h-12 rounded-lg px-3.5"
              />
              <TextField<LoginValues>
                name="password"
                label={t.password}
                type="password"
                enterKeyHint="go"
                autoComplete="current-password"
                placeholder={t.password}
                className="h-12 rounded-lg px-3.5"
                passwordVisibilityLabels={{
                  show: t.showPassword,
                  hide: t.hidePassword,
                }}
              />
              <Button
                type="submit"
                size="lg"
                disabled={login.isPending}
                className="starter-primary-button h-12 w-full"
              >
                {login.isPending ? t.pending : t.submit}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <Link href="/auth/forgot-password" className="underline">
                  {t.forgot}
                </Link>
                <AdminLocaleSelect label={t.language} />
              </div>
            </FieldGroup>
          </form>
        </FormProvider>
      </CardContent>
    </Card>
  );
}
