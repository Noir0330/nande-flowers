"use client";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import {
  PERMISSIONS,
  type Permission,
  PROTECTED_ADMIN_PERMISSIONS,
  type users,
} from "@/api/generated/contracts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useUpdateRoleSettings } from "../hooks/useUserAdmin";

const copy = {
  mn: {
    save: "Хадгалах",
    protected: "Удирдлагын үндсэн эрхүүдийг хадгална.",
    saved: "Эрхийн тохиргоо хадгалагдлаа.",
  },
  en: {
    save: "Save",
    protected: "Core administration permissions are protected.",
    saved: "Permissions saved.",
  },
  zh: { save: "保存", protected: "核心管理权限受到保护。", saved: "权限已保存。" },
};
const labels: Record<Permission, Record<"mn" | "en" | "zh", string>> = {
  "admin:access": {
    mn: "Удирдлагын хэсэгт нэвтрэх",
    en: "Access administration",
    zh: "访问管理后台",
  },
  "roles:manage": {
    mn: "Эрхийн тохиргоо удирдах",
    en: "Manage role permissions",
    zh: "管理角色权限",
  },
  "branches:manage": { mn: "Салбар удирдах", en: "Manage branches", zh: "管理分支" },
  "files:upload": { mn: "Файл байршуулах", en: "Upload files", zh: "上传文件" },
  "users:read": { mn: "Хэрэглэгч харах", en: "View users", zh: "查看用户" },
  "users:create": { mn: "Хэрэглэгч үүсгэх", en: "Create users", zh: "创建用户" },
  "users:update": {
    mn: "Хэрэглэгч засах, устгах",
    en: "Edit and delete users",
    zh: "编辑和删除用户",
  },
};

function RoleEditor({
  role,
  locale,
  canEdit,
}: {
  role: users.RoleSettings;
  locale: "mn" | "en" | "zh";
  canEdit: boolean;
}) {
  const [permissions, setPermissions] = useState<Permission[]>(role.permissions);
  const mutation = useUpdateRoleSettings();
  const { errorMessage } = useAdminErrors();
  const t = copy[locale];
  const save = async () => {
    try {
      await mutation.mutateAsync({ id: role.id, input: { version: role.version, permissions } });
      toast.success(t.saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  return (
    <section className="space-y-4 rounded-xl border p-5">
      <h2 className="text-lg font-semibold">{role.name}</h2>
      <p className="text-sm text-muted-foreground">{t.protected}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {PERMISSIONS.map((permission) => (
          <Label key={permission} className="flex items-center gap-3 rounded-lg border p-3">
            <Checkbox
              checked={permissions.includes(permission)}
              disabled={
                !canEdit ||
                mutation.isPending ||
                (role.name === "admin" && PROTECTED_ADMIN_PERMISSIONS.includes(permission))
              }
              onCheckedChange={(checked) =>
                setPermissions((current) =>
                  checked
                    ? [...current, permission]
                    : current.filter((item) => item !== permission),
                )
              }
            />
            {labels[permission][locale]}
          </Label>
        ))}
      </div>
      {canEdit ? (
        <Button
          type="button"
          disabled={
            mutation.isPending || JSON.stringify(permissions) === JSON.stringify(role.permissions)
          }
          onClick={() => void save()}
        >
          {t.save}
        </Button>
      ) : null}
    </section>
  );
}
export function RoleAccessDialog({
  open,
  onOpenChange,
  roles,
  locale,
  canEdit,
  eyebrow,
  title,
  description,
  closeLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: users.RoleSettings[];
  locale: "mn" | "en" | "zh";
  canEdit: boolean;
  eyebrow: ReactNode;
  title: ReactNode;
  description: ReactNode;
  closeLabel: string;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={eyebrow}
      title={title}
      description={description}
      closeLabel={closeLabel}
      className="max-w-3xl"
      bodyClassName="space-y-4 p-5"
    >
      {roles.map((role) => (
        <RoleEditor
          key={`${role.id}:${role.version}`}
          role={role}
          locale={locale}
          canEdit={canEdit}
        />
      ))}
    </ResponsiveDialog>
  );
}
