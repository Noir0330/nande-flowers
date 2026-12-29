"use client";

import { Loader2, LogOut, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { auth } from "@/api/generated/contracts";
import { ManagedImageField } from "@/components/form/ManagedImageField";
import { PhoneInput } from "@/components/form/PhoneInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useSession } from "@/features/auth/hooks/useSession";
import { useUpdateProfile } from "@/features/auth/hooks/useUpdateProfile";
import { uploadFileResult } from "@/lib/api/upload";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { AdminLocaleSelect } from "./AdminLocaleSelect";
import { AdminPageHeader } from "./AdminPageHeader";

const copy = {
  mn: {
    title: "Профайл",
    back: "Нүүр рүү буцах",
    account: "Хэрэглэгчийн мэдээлэл",
    name: "Нэр",
    email: "И-мэйл",
    phone: "Утас",
    role: "Role",
    branch: "Салбар",
    empty: "—",
    language: "Хэл",
    logout: "Системээс гарах",
    photo: "Профайл зураг",
    choosePhoto: "Зураг сонгох",
    replacePhoto: "Зураг солих",
    removePhoto: "Зураг устгах",
    uploading: "Зураг боловсруулж байна…",
    save: "Хадгалах",
    saving: "Хадгалж байна…",
    saved: "Профайлын мэдээлэл шинэчлэгдлээ.",
    uploadError: "Зургийг байршуулж чадсангүй.",
    invalidImage: "JPG, PNG эсвэл WebP зураг сонгоно уу.",
    imageTooLarge: "Зураг 10MB-аас ихгүй байна.",
  },
  en: {
    title: "Profile",
    back: "Back to dashboard",
    account: "Account details",
    name: "Name",
    email: "Email",
    phone: "Phone",
    role: "Role",
    branch: "Branch",
    empty: "—",
    language: "Language",
    logout: "Sign out",
    photo: "Profile photo",
    choosePhoto: "Choose photo",
    replacePhoto: "Replace photo",
    removePhoto: "Remove photo",
    uploading: "Processing image…",
    save: "Save",
    saving: "Saving…",
    saved: "Profile updated.",
    uploadError: "Could not upload the image.",
    invalidImage: "Choose a JPG, PNG, or WebP image.",
    imageTooLarge: "The image must be 10MB or smaller.",
  },
  zh: {
    title: "个人资料",
    back: "返回控制台",
    account: "账户信息",
    name: "姓名",
    email: "邮箱",
    phone: "电话",
    role: "角色",
    branch: "分支",
    empty: "—",
    language: "语言",
    logout: "退出系统",
    photo: "头像",
    choosePhoto: "选择图片",
    replacePhoto: "更换图片",
    removePhoto: "删除图片",
    uploading: "正在处理图片…",
    save: "保存",
    saving: "正在保存…",
    saved: "个人资料已更新。",
    uploadError: "无法上传图片。",
    invalidImage: "请选择 JPG、PNG 或 WebP 图片。",
    imageTooLarge: "图片不得超过 10MB。",
  },
} as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AdminProfileScreen() {
  const { errorMessage } = useAdminErrors();
  const { locale } = useLocale();
  const { session, isLoading } = useSession();
  const updateProfile = useUpdateProfile();
  const logout = useLogout();
  const router = useRouter();
  const formId = "admin-profile-form";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [avatarTouched, setAvatarTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    if (!session) return;
    setName(session.user.name);
    setEmail(session.user.email);
    setPhone(session.user.phone ?? "");
    setAvatarFile(null);
    setAvatarRemoved(false);
    setAvatarTouched(false);
  }, [session]);

  const hasChanges = useMemo(() => {
    if (!session) return false;
    return (
      name.trim() !== session.user.name ||
      email.trim().toLowerCase() !== session.user.email ||
      phone.trim() !== (session.user.phone ?? "") ||
      avatarTouched
    );
  }, [avatarTouched, email, name, phone, session]);

  const signOut = async () => {
    await logout.mutateAsync();
    router.replace("/");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || !hasChanges || uploading) return;

    try {
      setUploading(Boolean(avatarFile));
      const uploaded = avatarFile ? await uploadFileResult(avatarFile, "avatar") : null;
      const input: auth.ProfileUpdateInput = {
        version: session.user.version,
        ...(name.trim() !== session.user.name ? { name: name.trim() } : {}),
        ...(email.trim().toLowerCase() !== session.user.email
          ? { email: email.trim().toLowerCase() }
          : {}),
        ...(phone.trim() !== (session.user.phone ?? "") ? { phone: phone.trim() || null } : {}),
        ...(avatarTouched ? { avatarKey: uploaded?.key ?? null } : {}),
      };
      await updateProfile.mutateAsync(input);
      toast.success(t.saved);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  if (isLoading || !session) {
    return (
      <>
        <AdminPageHeader title={t.title} back={{ href: "/admin", label: t.back }} />
        <Skeleton className="h-96 max-w-4xl" />
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title={t.title}
        back={{ href: "/admin", label: t.back }}
        actions={
          <Button
            type="submit"
            form={formId}
            disabled={!hasChanges || uploading || updateProfile.isPending}
          >
            {uploading || updateProfile.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {uploading ? t.uploading : updateProfile.isPending ? t.saving : t.save}
          </Button>
        }
      />
      <section className="grid max-w-4xl gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Card>
          <CardHeader>
            <CardTitle>{t.account}</CardTitle>
          </CardHeader>
          <CardContent>
            <form id={formId} className="space-y-6" onSubmit={(event) => void submit(event)}>
              <ManagedImageField
                id="profile-photo"
                label={t.photo}
                labels={{
                  choose: t.choosePhoto,
                  replace: t.replacePhoto,
                  remove: t.removePhoto,
                }}
                initialImage={session.user.avatarUrl}
                file={avatarFile}
                removed={avatarRemoved}
                disabled={uploading || updateProfile.isPending}
                allowRemove
                layout="avatar"
                aspect={1}
                outputWidth={1024}
                outputHeight={1024}
                sourceName="profile-avatar"
                placeholder={initials(name)}
                avatarClassName="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary text-xl font-bold text-primary-foreground outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-center"
                onChange={(file, removed) => {
                  setAvatarFile(file);
                  setAvatarRemoved(removed);
                  setAvatarTouched(true);
                }}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="profile-name" required>
                    {t.name}
                  </Label>
                  <Input
                    id="profile-name"
                    className="h-10"
                    value={name}
                    maxLength={100}
                    required
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-email" required>
                    {t.email}
                  </Label>
                  <Input
                    id="profile-email"
                    className="h-10"
                    type="email"
                    value={email}
                    required
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-phone">{t.phone}</Label>
                  <PhoneInput
                    id="profile-phone"
                    className="h-10"
                    allowInternational
                    locale={locale}
                    value={phone}
                    onValueChange={setPhone}
                  />
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t.role}</span>
                  <p className="mt-1 font-medium">{session.role?.name ?? t.empty}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">{t.branch}</span>
                  <p className="mt-1 font-medium">{session.branch?.name ?? t.empty}</p>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>{t.language}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <AdminLocaleSelect label={t.language} />
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={logout.isPending}
              onClick={() => void signOut()}
            >
              <LogOut aria-hidden="true" />
              {t.logout}
            </Button>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
