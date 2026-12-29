"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { usePasswordRecoveryScreen } from "../hooks/usePasswordRecoveryScreen";

const copy = {
  mn: {
    request: "Нууц үг сэргээх",
    confirm: "Шинэ нууц үг тохируулах",
    email: "Имэйл",
    password: "Шинэ нууц үг (хамгийн багадаа 5 тэмдэгт)",
    submit: "Сэргээх холбоос илгээх",
    save: "Нууц үг хадгалах",
    sent: "Бүртгэл байгаа бол сэргээх холбоосоо имэйлээсээ шалгаарай. Өмнө авсан холбоос илгээсэн цагаасаа хойш 30 минут хүчинтэй. Энэ хугацаанд дахин имэйл илгээхгүй. Имэйл харагдахгүй бол Спам хавтсаа шалгаарай.",
    changed: "Нууц үг шинэчлэгдлээ.",
    invalid: "Сэргээх холбоос буруу байна.",
    back: "Нэвтрэх хэсэг рүү буцах",
  },
  en: {
    request: "Reset password",
    confirm: "Set a new password",
    email: "Email",
    password: "New password (at least 5 characters)",
    submit: "Send reset link",
    save: "Save password",
    sent: "If the account exists, check your email for a reset link. A previously sent link is valid for 30 minutes from its original request; no new email is sent while it is valid. If you cannot find it, check your spam folder.",
    changed: "Password changed.",
    invalid: "Invalid reset link.",
    back: "Back to login",
  },
  zh: {
    request: "重置密码",
    confirm: "设置新密码",
    email: "电子邮箱",
    password: "新密码（至少 5 个字符）",
    submit: "发送重置链接",
    save: "保存密码",
    sent: "如果账户存在，请检查邮箱中的重置链接。之前发送的链接自首次请求起 30 分钟内有效，有效期内不会重复发送邮件。如果未找到邮件，请检查垃圾邮件文件夹。",
    changed: "密码已更新。",
    invalid: "重置链接无效。",
    back: "返回登录",
  },
} as const;

export function PasswordRecoveryScreen({ mode }: { mode: "request" | "confirm" }) {
  const { errorMessage } = useAdminErrors();
  const { locale } = useLocale();
  const screen = usePasswordRecoveryScreen(mode);
  const t = copy[locale];
  return (
    <div className="starter-panel p-7 sm:p-9">
      <h1 className="starter-section-title">{mode === "request" ? t.request : t.confirm}</h1>
      {mode === "confirm" && !screen.token ? (
        <p role="alert" className="mt-5 text-red-700">
          {t.invalid}
        </p>
      ) : screen.success ? (
        <p role="status" className="mt-5">
          {mode === "request" ? t.sent : t.changed}
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            screen.submit();
          }}
          className="mt-6 space-y-4"
        >
          <label className="block text-sm font-medium" htmlFor="recovery-value">
            {mode === "request" ? t.email : t.password}
          </label>
          <Input
            id="recovery-value"
            className="min-h-12"
            type={mode === "request" ? "email" : "password"}
            autoComplete={mode === "request" ? "email" : "new-password"}
            required
            minLength={mode === "confirm" ? 5 : undefined}
            value={mode === "request" ? screen.email : screen.password}
            onChange={(event) =>
              mode === "request"
                ? screen.setEmail(event.target.value)
                : screen.setPassword(event.target.value)
            }
          />
          <Button className="starter-primary-button min-h-12 w-full" disabled={screen.pending}>
            {mode === "request" ? t.submit : t.save}
          </Button>
          {screen.error ? (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage(screen.error)}
            </p>
          ) : null}
        </form>
      )}
      <Link href="/login" className="mt-6 inline-block text-sm underline">
        {t.back}
      </Link>
    </div>
  );
}
