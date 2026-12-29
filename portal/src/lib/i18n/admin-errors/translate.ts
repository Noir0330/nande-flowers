import type { Locale } from "../config";
import { type ErrorKey, errorText } from "./catalog";

// Specific server codes take precedence over HTTP status (409 also covers duplicates).
export const apiErrorKeys: Record<string, ErrorKey> = {
  BAD_REQUEST: "validation",
  VALIDATION_ERROR: "validation",
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  NOT_FOUND: "notFound",
  CONFLICT: "conflict",
  INTERNAL_ERROR: "server",
  TOO_MANY_REQUESTS: "rateLimit",
  EMAIL_IN_USE: "emailInUse",
  INVALID_BRANCH: "branch",
  INVALID_ROLE: "role",
  LAST_ADMIN: "lastAdmin",
  PROTECTED_ROLE_PERMISSIONS: "protectedPermissions",
  INVALID_AVATAR_KEY: "uploadKey",
};
export const messageErrorKeys: Record<string, ErrorKey> = {
  "Invalid email or password": "credentials",
  "Invalid or expired reset link": "resetInvalid",
  "Reset link was already used": "resetUsed",
  "Enter a valid email address": "email",
  "Enter your password": "password",
  "Invalid phone number": "phone",
  "Could not upload the file": "upload",
  "Could not upload the image": "upload",
  "Invalid upload key": "uploadKey",
  "Invalid avatar key": "uploadKey",
  "Uploaded file was not found": "uploadMissing",
  "The uploaded file is not a valid image": "imageInvalid",
  "The uploaded image MIME type does not match its content": "imageInvalid",
  "The uploaded file type or size is invalid": "fileInvalid",
  "Upload owner is supported only for avatars": "uploadOwner",
  "The video must be 100 MB or smaller": "videoSize",
  "The image must be 10 MB or smaller": "imageSize",
  "The uploaded video could not be optimized": "videoOptimize",
  "Video uploads are not allowed here": "videoNotAllowed",
  "Permissions must be unique": "permissionsUnique",
  "At least one profile field is required": "updateRequired",
  "At least one user field is required": "updateRequired",
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;
}

function knownMessage(message: unknown): ErrorKey | undefined {
  if (typeof message !== "string") return;
  if (Object.hasOwn(messageErrorKeys, message)) return messageErrorKeys[message];
  if (/^[a-z-]+(?::[a-z-]+)+ is required with [a-z-]+(?::[a-z-]+)+$/.test(message))
    return "permissionDependency";
}

export function validationMessage(issue: unknown, locale: Locale): string {
  const value = record(issue);
  if (!value) return errorText(locale, "invalid");
  const known = knownMessage(value.message);
  if (known) return errorText(locale, known);
  const path = Array.isArray(value.path) ? value.path : [];
  const field = path.at(-1);
  if (field === "token") return errorText(locale, "resetInvalid");
  if (value.code === "invalid_type" && value.input === undefined)
    return errorText(locale, value.expected === "number" ? "number" : "fieldRequired");
  if (value.code === "invalid_format") {
    if (value.format === "email") return errorText(locale, "email");
    if (value.format === "url") return errorText(locale, "url");
    if (value.format === "uuid") return errorText(locale, "selection");
  }
  if (value.code === "too_small" || value.code === "too_big") {
    const small = value.code === "too_small";
    const limit = small ? value.minimum : value.maximum;
    if (typeof limit !== "number") return errorText(locale, "invalid");
    const origin = value.origin;
    if (small && origin === "string" && limit === 1) return errorText(locale, "fieldRequired");
    const key =
      origin === "string"
        ? small
          ? "minLength"
          : "maxLength"
        : origin === "array"
          ? small
            ? "minItems"
            : "maxItems"
          : small
            ? value.inclusive === false
              ? "greaterThan"
              : "minimum"
            : value.inclusive === false
              ? "lessThan"
              : "maximum";
    return errorText(locale, key, { limit });
  }
  if (value.code === "invalid_value") return errorText(locale, "selection");
  return errorText(locale, "invalid");
}

const fieldLabels: Record<string, Record<Locale, string>> = {
  name: { mn: "Нэр", en: "Name", zh: "姓名" },
  email: { mn: "Имэйл", en: "Email", zh: "邮箱" },
  password: { mn: "Нууц үг", en: "Password", zh: "密码" },
  phone: { mn: "Утас", en: "Phone", zh: "电话" },
  branchId: { mn: "Салбар", en: "Branch", zh: "分支" },
  roleId: { mn: "Эрх", en: "Role", zh: "角色" },
  registrationNumber: { mn: "Регистрийн дугаар", en: "Registration number", zh: "注册号码" },
};

function validationDetails(details: unknown, locale: Locale): string | undefined {
  if (!Array.isArray(details) || details.length === 0) return;
  const messages = details.slice(0, 5).map((issue) => {
    const value = record(issue);
    const path = Array.isArray(value?.path) ? value.path : [];
    // Do not display raw server paths or values, which may contain internal details.
    const label = path
      .map((part) => {
        if (typeof part === "string" && Object.hasOwn(fieldLabels, part))
          return fieldLabels[part][locale];
        if (typeof part === "number" && Number.isSafeInteger(part) && part >= 0)
          return String(part + 1);
        return undefined;
      })
      .filter(Boolean)
      .join(" · ");
    const message = validationMessage(issue, locale);
    return label ? `${label}: ${message}` : message;
  });
  return [...new Set(messages)].join("\n");
}

export function getErrorMessage(error: unknown, locale: Locale, fallback?: string): string {
  const value = record(error);
  const code = typeof value?.code === "string" ? value.code : undefined;
  if (code === "VALIDATION_ERROR")
    return validationDetails(value?.details, locale) ?? errorText(locale, "validation");
  // Generic codes can carry distinct login and upload messages.
  const genericCodes = ["BAD_REQUEST", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT"];
  if (code && !genericCodes.includes(code) && Object.hasOwn(apiErrorKeys, code))
    return errorText(locale, apiErrorKeys[code]);
  const known = knownMessage(value?.message ?? error);
  if (known) return errorText(locale, known);
  if (code && Object.hasOwn(apiErrorKeys, code)) return errorText(locale, apiErrorKeys[code]);
  const statusKeys: Record<number, ErrorKey> = {
    400: "validation",
    401: "unauthorized",
    403: "forbidden",
    404: "notFound",
    408: "network",
    409: "conflict",
    413: "fileInvalid",
    415: "fileInvalid",
    422: "validation",
    429: "rateLimit",
  };
  if (typeof value?.status === "number") {
    if (value.status >= 500) return errorText(locale, "server");
    if (statusKeys[value.status]) return errorText(locale, statusKeys[value.status]);
  }
  if (value?.name === "TypeError" && /fetch|network|load failed/i.test(String(value.message)))
    return errorText(locale, "network");
  // Unknown exception text is never exposed to the user.
  return fallback ?? errorText(locale, "unexpected");
}
