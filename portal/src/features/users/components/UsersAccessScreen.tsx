"use client";

import { Plus, ShieldCheck, UsersRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { users } from "@/api/generated/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdminDataTable,
  type AdminDataTableColumn,
} from "@/features/admin/components/AdminDataTable";
import { AdminItemActions } from "@/features/admin/components/AdminItemActions";
import { AdminListFilterField } from "@/features/admin/components/AdminListFilterField";
import { AdminListFilterSettings } from "@/features/admin/components/AdminListFilterSettings";
import { AdminListFilters } from "@/features/admin/components/AdminListFilters";
import { AdminPageHeader } from "@/features/admin/components/AdminPageHeader";
import { AdminPagination } from "@/features/admin/components/AdminPagination";
import { AdminTableColumnSettings } from "@/features/admin/components/AdminTableColumnSettings";
import { useAdminListFilterPreferences } from "@/features/admin/hooks/useAdminListFilterPreferences";
import { useAdminTableColumnPreferences } from "@/features/admin/hooks/useAdminTableColumnPreferences";
import { useSession } from "@/features/auth/hooks/useSession";
import { useAdminErrors } from "@/lib/i18n/admin-errors/useAdminErrors";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { useAdminUsers, useDeleteUser, useUserAdminOptions } from "../hooks/useUserAdmin";
import { RoleAccessDialog } from "./RoleAccessSettings";
import { UserDialog } from "./UserDialog";

const copy = {
  mn: {
    eyebrow: "ХАНДАЛТЫН УДИРДЛАГА",
    title: "Хэрэглэгч ба эрх",
    description: "Хэрэглэгч, эрх болон салбарын мэдээллийг удирдана.",
    add: "Хэрэглэгч нэмэх",
    users: "Хэрэглэгчид",
    usersHelp: "Таны удирдах эрхтэй хэрэглэгчид.",
    search: "Хайлт",
    searchPlaceholder: "Нэр, и-мэйл, утас...",
    allRoles: "Бүгд",
    allBranches: "Бүгд",
    allStatuses: "Бүгд",
    roles: "Эрхийн тохиргоо",
    rolesHelp:
      "Эрхийн түвшин бүр ямар мэдээлэл харах, засах болон ямар үйлдэл хийх боломжтойг харуулна.",
    empty: "Хэрэглэгч олдсонгүй.",
    name: "Нэр",
    email: "И-мэйл",
    phone: "Утас",
    registrationNumber: "Регистрийн дугаар",
    photo: "Профайл зураг",
    choosePhoto: "Зураг сонгох",
    replacePhoto: "Зураг солих",
    removePhoto: "Зураг устгах",
    uploading: "Зураг боловсруулж байна…",
    uploadError: "Зургийг байршуулж чадсангүй.",
    createdPhotoFailed: "Хэрэглэгч үүссэн боловч зургийг байршуулж чадсангүй.",
    invalidImage: "JPG, PNG эсвэл WebP зураг сонгоно уу.",
    imageTooLarge: "Зураг 10MB-аас ихгүй байна.",
    role: "Эрхийн түвшин",
    branch: "Салбар",
    status: "Төлөв",
    password: "Нууц үг",
    passwordOptional: "Шинэ нууц үг (өөрчлөх бол)",
    active: "Идэвхтэй",
    disabled: "Идэвхгүй",
    noBranch: "Салбаргүй",
    editTitle: "Хэрэглэгч засах",
    createTitle: "Шинэ хэрэглэгч",
    save: "Хадгалах",
    cancel: "Болих",
    actions: "Үйлдэл",
    edit: "Засах",
    remove: "Устгах",
    created: "Хэрэглэгч үүсгэлээ.",
    updated: "Хэрэглэгчийн мэдээлэл шинэчлэгдлээ.",
    deleted: "Хэрэглэгчийг устгалаа.",
    confirmDelete: "Энэ хэрэглэгчийг устгах уу?",
    loadError: "Хэрэглэгчийн мэдээллийг ачаалж чадсангүй.",
    required: "Шаардлагатай талбаруудыг бөглөнө үү.",
    passwordLength: "Нууц үг хамгийн багадаа 5 тэмдэгт байна.",
    invalidRegistrationNumber: "Регистрийн дугаар 2 кирилл үсэг, 8 оронтой байна.",
    permissions: "Зөвшөөрөгдсөн үйлдлүүд",
  },
  en: {
    eyebrow: "ACCESS CONTROL",
    title: "Users and access",
    description: "Manage user accounts, roles and branch assignments.",
    add: "Add user",
    users: "Users",
    usersHelp: "Accounts that you are allowed to administer.",
    search: "Search",
    searchPlaceholder: "Name, email, phone...",
    allRoles: "All",
    allBranches: "All",
    allStatuses: "All",
    roles: "Access settings",
    rolesHelp: "See what each access level can view, edit, and manage.",
    empty: "No users found.",
    name: "Name",
    email: "Email",
    phone: "Phone",
    registrationNumber: "Registration number",
    photo: "Profile photo",
    choosePhoto: "Choose photo",
    replacePhoto: "Replace photo",
    removePhoto: "Remove photo",
    uploading: "Processing image…",
    uploadError: "Could not upload the image.",
    createdPhotoFailed: "The user was created, but the photo could not be uploaded.",
    invalidImage: "Choose a JPG, PNG, or WebP image.",
    imageTooLarge: "The image must be 10MB or smaller.",
    role: "Access level",
    branch: "Branch",
    status: "Status",
    password: "Password",
    passwordOptional: "New password (optional)",
    active: "Active",
    disabled: "Disabled",
    noBranch: "No branch",
    editTitle: "Edit user",
    createTitle: "New user",
    save: "Save",
    cancel: "Cancel",
    actions: "Actions",
    edit: "Edit",
    remove: "Delete",
    created: "User created.",
    updated: "User updated.",
    deleted: "User deleted.",
    confirmDelete: "Delete this user?",
    loadError: "Could not load user administration data.",
    required: "Complete all required fields.",
    passwordLength: "The password must be at least 5 characters.",
    invalidRegistrationNumber: "Use 2 Cyrillic letters followed by 8 digits.",
    permissions: "Allowed actions",
  },
  zh: {
    eyebrow: "访问控制",
    title: "用户与权限",
    description: "通过固定角色和分支分配来控制用户的数据访问范围。",
    add: "添加用户",
    users: "用户",
    usersHelp: "您有权管理的用户账户。",
    search: "搜索",
    searchPlaceholder: "姓名、邮箱、电话...",
    allRoles: "全部",
    allBranches: "全部",
    allStatuses: "全部",
    roles: "权限设置",
    rolesHelp: "查看每个权限级别可以查看、编辑和管理的内容。",
    empty: "未找到用户。",
    name: "姓名",
    email: "邮箱",
    phone: "电话",
    registrationNumber: "注册号码",
    photo: "头像",
    choosePhoto: "选择图片",
    replacePhoto: "更换图片",
    removePhoto: "删除图片",
    uploading: "正在处理图片…",
    uploadError: "无法上传图片。",
    createdPhotoFailed: "用户已创建，但头像上传失败。",
    invalidImage: "请选择 JPG、PNG 或 WebP 图片。",
    imageTooLarge: "图片不得超过 10MB。",
    role: "权限级别",
    branch: "分支",
    status: "状态",
    password: "密码",
    passwordOptional: "新密码（可选）",
    active: "启用",
    disabled: "停用",
    noBranch: "无分支",
    editTitle: "编辑用户",
    createTitle: "新用户",
    save: "保存",
    cancel: "取消",
    actions: "操作",
    edit: "编辑",
    remove: "删除",
    created: "用户已创建。",
    updated: "用户已更新。",
    deleted: "用户已删除。",
    confirmDelete: "确定删除该用户吗？",
    loadError: "无法加载用户管理数据。",
    required: "请填写所有必填字段。",
    passwordLength: "密码至少需要 5 个字符。",
    invalidRegistrationNumber: "请输入2个西里尔字母，后接8位数字。",
    permissions: "允许的操作",
  },
} as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const userFilters = ["search", "role", "branch", "status"] as const;
type UserFilter = (typeof userFilters)[number];

const userTableColumns = ["role", "branch", "status"] as const;
type UserTableColumn = (typeof userTableColumns)[number];

export function UsersAccessScreen() {
  const { errorMessage } = useAdminErrors();
  const { locale } = useLocale();
  const t = copy[locale];
  const { session } = useSession();
  const [userListQuery, setUserListQuery] = useState<users.UserListQuery>({
    page: 1,
    pageSize: 25,
  });
  const {
    visibleFilters,
    filtersVisible,
    filtersCollapsed,
    setFilterVisible: setStoredFilterVisible,
    setFilterPanelVisible,
    setFilterPanelCollapsed,
  } = useAdminListFilterPreferences({
    filters: userFilters,
    defaultVisibleFilters: userFilters,
    filterStorageKey: "starter-user-list-visible-filters-v1",
    panelStorageKey: "starter-user-list-filter-panel-visible-v1",
  });
  const {
    columnOrder,
    visibleColumns,
    pinnedColumns,
    orderedVisibleColumns,
    setColumnVisible,
    setColumnPinned,
    clearPinnedColumns,
    moveColumn,
    resetColumns,
  } = useAdminTableColumnPreferences({
    columns: userTableColumns,
    storageKey: "starter-user-list-columns-v1",
  });
  const usersQuery = useAdminUsers(userListQuery);
  const optionsQuery = useUserAdminOptions();
  const deleteMutation = useDeleteUser();
  const [selectedUser, setSelectedUser] = useState<users.AdminUser | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [dialogSession, setDialogSession] = useState(0);

  const options = optionsQuery.data;
  const canManageRoles = session?.permissions.includes("roles:manage") ?? false;
  const canCreate = session?.permissions.includes("users:create") ?? false;
  const canUpdate = session?.permissions.includes("users:update") ?? false;
  const canOpen = canUpdate;
  const activeFilterCount = Object.entries(userListQuery).filter(
    ([key, value]) => key !== "page" && key !== "pageSize" && Boolean(value),
  ).length;
  const setFilter = (patch: Partial<users.UserListQuery>) =>
    setUserListQuery((current) => ({ ...current, ...patch, page: 1 }));
  const setFilterVisible = (filter: UserFilter, visible: boolean) => {
    setStoredFilterVisible(filter, visible);
    if (visible) return;
    if (filter === "search") setFilter({ search: undefined });
    if (filter === "role") setFilter({ roleId: undefined });
    if (filter === "branch") setFilter({ branchId: undefined });
    if (filter === "status") setFilter({ status: undefined });
  };

  const beginCreate = () => {
    setSelectedUser(null);
    setDialogSession((session) => session + 1);
    setDialogOpen(true);
  };

  const beginEdit = (user: users.AdminUser) => {
    if (!canOpen) return;
    setSelectedUser(user);
    setDialogSession((session) => session + 1);
    setDialogOpen(true);
  };

  const remove = async (user: users.AdminUser) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteMutation.mutateAsync({ id: user.id, version: user.version });
      toast.success(t.deleted);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const configurableColumns: Record<UserTableColumn, AdminDataTableColumn<users.AdminUser>> = {
    role: {
      id: "role",
      header: t.role,
      width: 180,
      cell: (user) => user.role.name,
    },
    branch: {
      id: "branch",
      header: t.branch,
      width: 180,
      cell: (user) => user.branch?.name ?? t.noBranch,
    },
    status: {
      id: "status",
      header: t.status,
      width: 140,
      cell: (user) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
            user.status === "ACTIVE"
              ? "bg-emerald-100 text-emerald-800"
              : "bg-stone-200 text-stone-700"
          }`}
        >
          {user.status === "ACTIVE" ? t.active : t.disabled}
        </span>
      ),
    },
  };

  const tableColumns: AdminDataTableColumn<users.AdminUser>[] = [
    {
      id: "identity",
      header: t.name,
      width: 430,
      cell: (user) => (
        <div className="flex items-center gap-3">
          <span className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
            {user.avatarUrl ? (
              // biome-ignore lint/performance/noImgElement: avatar is served by the configured object store.
              <img src={user.avatarUrl} alt="" className="size-full object-cover object-top" />
            ) : (
              initials(user.name)
            )}
          </span>
          <span>
            <strong className="block font-medium">{user.name}</strong>
            <span className="block text-xs text-muted-foreground">{user.email}</span>
            {user.phone ? (
              <span className="block text-xs text-muted-foreground">{user.phone}</span>
            ) : null}
          </span>
        </div>
      ),
    },
    ...orderedVisibleColumns.map((column) => ({
      ...configurableColumns[column],
      pinned: pinnedColumns.includes(column),
    })),
    ...(canUpdate
      ? [
          {
            id: "actions",
            header: null,
            headerAriaLabel: t.actions,
            width: 56,
            headerClassName: "text-right",
            cellClassName: "text-right",
            stopRowActivation: true,
            cell: (user) => (
              <AdminItemActions
                label={`${t.actions}: ${user.name}`}
                editLabel={t.edit}
                deleteLabel={t.remove}
                onEdit={() => beginEdit(user)}
                onDelete={() => remove(user)}
                deleteDisabled={deleteMutation.isPending}
              />
            ),
          } satisfies AdminDataTableColumn<users.AdminUser>,
        ]
      : []),
  ];

  if (usersQuery.isLoading || optionsQuery.isLoading) {
    return (
      <>
        <AdminPageHeader title={t.users} />
        <div className="space-y-6">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-80 w-full" />
        </div>
      </>
    );
  }

  if (usersQuery.isError || optionsQuery.isError || !options) {
    return (
      <>
        <AdminPageHeader title={t.users} />
        <Card>
          <CardContent className="py-10 text-center text-destructive">{t.loadError}</CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title={t.users}
        actions={
          <div className="flex items-center gap-2">
            <AdminListFilterSettings
              filters={
                [
                  { value: "search", label: t.search },
                  { value: "role", label: t.role },
                  { value: "branch", label: t.branch },
                  { value: "status", label: t.status },
                ] satisfies Array<{ value: UserFilter; label: string }>
              }
              visibleFilters={visibleFilters}
              filtersVisible={filtersVisible}
              activeFilterCount={activeFilterCount}
              idPrefix="user-list"
              onFilterVisibleChange={setFilterVisible}
              onFiltersVisibleChange={setFilterPanelVisible}
            />
            <AdminTableColumnSettings
              columns={[
                { value: "role", label: t.role },
                { value: "branch", label: t.branch },
                { value: "status", label: t.status },
              ]}
              columnOrder={columnOrder}
              visibleColumns={visibleColumns}
              pinnedColumns={pinnedColumns}
              idPrefix="user-list"
              onColumnVisibleChange={setColumnVisible}
              onColumnPinnedChange={setColumnPinned}
              onColumnMove={moveColumn}
              onClearPinnedColumns={clearPinnedColumns}
              onReset={resetColumns}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setRolesOpen(true)}
              title={t.roles}
              aria-label={t.roles}
            >
              <ShieldCheck aria-hidden="true" />
              <span className="hidden lg:inline">{t.roles}</span>
            </Button>
            {canCreate ? (
              <Button
                type="button"
                onClick={beginCreate}
                disabled={!options.roles.length}
                title={t.add}
                aria-label={t.add}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden lg:inline">{t.add}</span>
              </Button>
            ) : null}
          </div>
        }
      />
      <section className="space-y-8">
        <AdminListFilters
          value={userListQuery}
          onChange={(next) => setUserListQuery({ ...next, page: 1 })}
          clearValue={{ page: 1, pageSize: userListQuery.pageSize }}
          activeFilterCount={activeFilterCount}
          mobileActiveFilterCount={Math.max(
            0,
            activeFilterCount - Number(Boolean(userListQuery.search)),
          )}
          desktopVisible={filtersVisible && visibleFilters.length > 0}
          desktopCollapsed={filtersCollapsed}
          onDesktopCollapsedChange={setFilterPanelCollapsed}
          search={{
            label: t.search,
            placeholder: t.searchPlaceholder,
            value: userListQuery.search ?? "",
            onChange: (value) => setFilter({ search: value || undefined }),
            desktopVisible: visibleFilters.includes("search"),
          }}
        >
          {({ value: userListQuery, setFilter, isMobile, idPrefix, search }) => (
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {search}
              {isMobile || visibleFilters.includes("role") ? (
                <AdminListFilterField label={t.role} htmlFor={`${idPrefix}-role`}>
                  <Select
                    value={userListQuery.roleId ?? "all"}
                    onValueChange={(value) =>
                      setFilter({ roleId: value === "all" ? undefined : value })
                    }
                  >
                    <SelectTrigger id={`${idPrefix}-role`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t.allRoles}</SelectItem>
                      {options.roles.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </AdminListFilterField>
              ) : null}
              {isMobile || visibleFilters.includes("branch") ? (
                <AdminListFilterField label={t.branch} htmlFor={`${idPrefix}-branch`}>
                  <Select
                    value={userListQuery.branchId ?? "all"}
                    onValueChange={(value) =>
                      setFilter({ branchId: value === "all" ? undefined : value })
                    }
                  >
                    <SelectTrigger id={`${idPrefix}-branch`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t.allBranches}</SelectItem>
                      {options.branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </AdminListFilterField>
              ) : null}
              {isMobile || visibleFilters.includes("status") ? (
                <AdminListFilterField label={t.status} htmlFor={`${idPrefix}-status`}>
                  <Select
                    value={userListQuery.status ?? "all"}
                    onValueChange={(value) =>
                      setFilter({
                        status: value === "all" ? undefined : (value as users.UserStatus),
                      })
                    }
                  >
                    <SelectTrigger id={`${idPrefix}-status`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t.allStatuses}</SelectItem>
                      <SelectItem value="ACTIVE">{t.active}</SelectItem>
                      <SelectItem value="DISABLED">{t.disabled}</SelectItem>
                    </SelectContent>
                  </Select>
                </AdminListFilterField>
              ) : null}
            </div>
          )}
        </AdminListFilters>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UsersRound aria-hidden="true" />
              {t.users}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AdminDataTable
              rows={usersQuery.data?.items ?? []}
              columns={tableColumns}
              getRowKey={(user) => user.id}
              emptyMessage={t.empty}
              onRowActivate={canOpen ? beginEdit : undefined}
              getRowAriaLabel={(user) => `${t.edit}: ${user.name}`}
            />
            {usersQuery.data ? (
              <AdminPagination
                page={userListQuery.page}
                pageSize={usersQuery.data.pageSize}
                total={usersQuery.data.total}
                onPageChange={(page) => setUserListQuery((current) => ({ ...current, page }))}
              />
            ) : null}
          </CardContent>
        </Card>

        <RoleAccessDialog
          open={rolesOpen}
          onOpenChange={setRolesOpen}
          eyebrow={t.eyebrow}
          title={t.roles}
          description={t.rolesHelp}
          closeLabel={t.cancel}
          roles={options.roles}
          locale={locale}
          canEdit={canManageRoles}
        />

        <UserDialog
          key={dialogSession}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          user={selectedUser}
          options={options}
          copy={t}
          locale={locale}
          canEdit={selectedUser ? canUpdate : canCreate}
        />
      </section>
    </>
  );
}
