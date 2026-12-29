// Generated from backend/packages/contracts/src. Do not edit by hand.
// Regenerate with: cd backend && pnpm gen:contracts
import { z } from "zod";
import { optimizedAvatarKeySchema } from "./files";
import { PERMISSIONS } from "./permissions";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const tokenPairSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int(),
});
export type TokenPair = z.infer<typeof tokenPairSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const meSchema = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.email(),
    name: z.string(),
    phone: z.string().nullable(),
    avatarUrl: z.url().nullable(),
    version: z.number().int().nonnegative(),
  }),
  role: z
    .object({
      id: z.uuid(),
      name: z.string(),
    })
    .nullable(),
  branch: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  permissions: z.array(z.enum(PERMISSIONS)),
});
export type Me = z.infer<typeof meSchema>;

const profileEmailSchema = z.string().trim().toLowerCase().pipe(z.email());
const profileNameSchema = z.string().trim().min(1).max(100);
export const phoneSchema = z
  .string()
  .trim()
  .min(4)
  .max(32)
  .regex(/^[0-9+()\s.-]+$/, "Invalid phone number");

export const profileUpdateSchema = z
  .object({
    version: z.number().int().nonnegative(),
    email: profileEmailSchema.optional(),
    name: profileNameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    avatarKey: optimizedAvatarKeySchema.nullable().optional(),
  })
  .refine(
    (value) =>
      value.email !== undefined ||
      value.name !== undefined ||
      value.phone !== undefined ||
      value.avatarKey !== undefined,
    { message: "At least one profile field is required" },
  );
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const requestPasswordResetSchema = z.object({ email: z.email() });
export const resetPasswordSchema = z.object({
  token: z.string().min(32),
  password: z.string().min(5),
});
