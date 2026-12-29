"use client";

import { Loader2 } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import type { users } from "@/api/generated/contracts";
import { ManagedImageField } from "@/components/form/ManagedImageField";
import { PasswordInput } from "@/components/form/PasswordInput";
import { PhoneInput } from "@/components/form/PhoneInput";
import {
  isValidRegistrationNumber,
  RegistrationNumberInput,
} from "@/components/form/RegistrationNumberInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uploadFileResult } from "@/lib/api/upload";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useCreateUser, useUpdateUser } from "../hooks/useUserAdmin";

type UserDialogCopy = {
  eyebrow: string;
  description: string;
  editTitle: string;
  createTitle: string;
  name: string;
  email: string;
  phone: string;
  registrationNumber: string;
  photo: string;
  choosePhoto: string;
  replacePhoto: string;
  removePhoto: string;
  uploading: string;
  uploadError: string;
  createdPhotoFailed: string;
  invalidImage: string;
  imageTooLarge: string;
  password: string;
  passwordOptional: string;
  role: string;
  branch: string;
  status: string;
  active: string;
  disabled: string;
  noBranch: string;
  save: string;
  cancel: string;
  created: string;
  updated: string;
  required: string;
  passwordLength: string;
  invalidRegistrationNumber: string;
};

type UserDraft = {
  email: string;
  name: string;
  phone: string;
  registrationNumber: string;
  password: string;
  status: users.UserStatus;
  roleId: string;
  branchId: string;
};

type ContentLocale = "mn" | "en" | "zh";
type UserDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: users.AdminUser | null;
  options: users.UserAdminOptions;
  copy: UserDialogCopy;
  locale: ContentLocale;
  canEdit: boolean;
};

const passwordVisibilityLabels = {
  mn: { show: "Нууц үгийг харуулах", hide: "Нууц үгийг нуух" },
  en: { show: "Show password", hide: "Hide password" },
  zh: { show: "显示密码", hide: "隐藏密码" },
} as const;
function initialDraft(user: users.AdminUser | null, options: users.UserAdminOptions): UserDraft {
  if (user) {
    return {
      email: user.email,
      name: user.name,
      phone: user.phone ?? "",
      registrationNumber: user.registrationNumber ?? "",
      password: "",
      status: user.status,
      roleId: user.role.id,
      branchId: user.branch?.id ?? "",
    };
  }

  const role = options.roles[0];
  return {
    email: "",
    name: "",
    phone: "",
    registrationNumber: "",
    password: "",
    status: "ACTIVE",
    roleId: role?.id ?? "",
    branchId: "",
  };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function UserDialog({
  open,
  onOpenChange,
  user,
  options,
  copy,
  locale,
  canEdit,
}: UserDialogProps) {
  const { errorMessage } = useAdminErrors();
  const formId = useId();
  const [draft, setDraft] = useState<UserDraft>(() => initialDraft(user, options));
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [photoTouched, setPhotoTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const pending = createMutation.isPending || updateMutation.isPending || uploading;

  const setOpen = (nextOpen: boolean) => {
    if (!nextOpen && pending) return;
    onOpenChange(nextOpen);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canEdit) return;
    if (!draft.name.trim() || !draft.email.trim() || !draft.roleId) {
      toast.error(copy.required);
      return;
    }
    if (
      draft.registrationNumber.trim() &&
      !isValidRegistrationNumber(draft.registrationNumber.trim())
    ) {
      toast.error(copy.invalidRegistrationNumber);
      return;
    }
    if ((!user || draft.password) && draft.password.length < 5) {
      toast.error(copy.passwordLength);
      return;
    }
    try {
      if (user) {
        setUploading(Boolean(photoFile));
        const uploaded = photoFile
          ? await uploadFileResult(photoFile, "avatar", { ownerId: user.id })
          : null;
        await updateMutation.mutateAsync({
          id: user.id,
          input: {
            version: user.version,
            email: draft.email,
            name: draft.name,
            phone: draft.phone.trim() || null,
            registrationNumber: draft.registrationNumber.trim() || null,
            status: draft.status,
            roleId: draft.roleId,
            branchId: draft.branchId || null,
            ...(photoTouched ? { avatarKey: uploaded?.key ?? null } : {}),
            ...(draft.password ? { password: draft.password } : {}),
          },
        });
        toast.success(copy.updated);
      } else {
        const created = await createMutation.mutateAsync({
          email: draft.email,
          name: draft.name,
          phone: draft.phone.trim() || null,
          registrationNumber: draft.registrationNumber.trim() || null,
          password: draft.password,
          status: draft.status,
          roleId: draft.roleId,
          branchId: draft.branchId || null,
        });
        if (photoFile) {
          setUploading(true);
          try {
            const uploaded = await uploadFileResult(photoFile, "avatar", {
              ownerId: created.id,
            });
            await updateMutation.mutateAsync({
              id: created.id,
              input: { version: created.version, avatarKey: uploaded.key },
            });
          } catch {
            toast.warning(copy.createdPhotoFailed);
            onOpenChange(false);
            return;
          }
        }
        toast.success(copy.created);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(errorMessage(error, copy.uploadError));
    } finally {
      setUploading(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      eyebrow={copy.eyebrow}
      title={user ? copy.editTitle : copy.createTitle}
      description={copy.description}
      closeLabel={copy.cancel}
      className="max-w-[56rem]"
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            {copy.cancel}
          </Button>
          {canEdit ? (
            <Button type="submit" form={formId} disabled={pending}>
              {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {uploading ? copy.uploading : copy.save}
            </Button>
          ) : null}
        </div>
      }
    >
      <form id={formId} className="space-y-5 p-5" onSubmit={(event) => void submit(event)}>
        <fieldset disabled={!canEdit} className="space-y-5">
          <ManagedImageField
            id={`${formId}-photo`}
            label={copy.photo}
            labels={{
              choose: copy.choosePhoto,
              replace: copy.replacePhoto,
              remove: copy.removePhoto,
            }}
            initialImage={user?.avatarUrl ?? null}
            file={photoFile}
            removed={photoRemoved}
            disabled={pending}
            allowRemove
            layout="avatar"
            aspect={1}
            outputWidth={1024}
            outputHeight={1024}
            sourceName="user-avatar"
            placeholder={initials(draft.name)}
            initialImageClassName="size-full object-cover object-top"
            className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center"
            onChange={(file, removed) => {
              setPhotoFile(file);
              setPhotoRemoved(removed);
              setPhotoTouched(true);
            }}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-name`} required>
                {copy.name}
              </Label>
              <Input
                id={`${formId}-name`}
                className="h-10"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-email`} required>
                {copy.email}
              </Label>
              <Input
                id={`${formId}-email`}
                className="h-10"
                type="email"
                value={draft.email}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-phone`}>{copy.phone}</Label>
              <PhoneInput
                id={`${formId}-phone`}
                className="h-10"
                allowInternational
                locale={locale}
                value={draft.phone}
                onValueChange={(phone) => setDraft({ ...draft, phone })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-registrationNumber`}>{copy.registrationNumber}</Label>
              <RegistrationNumberInput
                id={`${formId}-registrationNumber`}
                value={draft.registrationNumber}
                onValueChange={(registrationNumber) => setDraft({ ...draft, registrationNumber })}
                locale={locale}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-password`} required={!user}>
                {user ? copy.passwordOptional : copy.password}
              </Label>
              <PasswordInput
                id={`${formId}-password`}
                className="h-10"
                name="password"
                autoComplete="new-password"
                value={draft.password}
                minLength={user ? undefined : 5}
                onChange={(event) => setDraft({ ...draft, password: event.target.value })}
                required={!user}
                showPasswordLabel={passwordVisibilityLabels[locale].show}
                hidePasswordLabel={passwordVisibilityLabels[locale].hide}
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-role`} required>
                {copy.role}
              </Label>
              <Select
                value={draft.roleId}
                onValueChange={(value) => setDraft({ ...draft, roleId: value })}
                required
              >
                <SelectTrigger id={`${formId}-role`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      <span className="inline-flex items-center gap-2">{role.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-branch`}>{copy.branch}</Label>
              <Select
                value={draft.branchId || "none"}
                onValueChange={(value) =>
                  setDraft({ ...draft, branchId: value === "none" ? "" : value })
                }
              >
                <SelectTrigger id={`${formId}-branch`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{copy.noBranch}</SelectItem>
                  {options.branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-status`} required>
                {copy.status}
              </Label>
              <Select
                value={draft.status}
                required
                onValueChange={(value) => setDraft({ ...draft, status: value as users.UserStatus })}
              >
                <SelectTrigger id={`${formId}-status`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">{copy.active}</SelectItem>
                  <SelectItem value="DISABLED">{copy.disabled}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}
