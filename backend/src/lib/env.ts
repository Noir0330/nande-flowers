import { z } from "zod";

// Validate server-only configuration before the API accepts requests.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(4100),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must have at least 32 characters"),
  COOKIE_SECURE: z.stringbool().default(true),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().default(900),
  REFRESH_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .default(60 * 60 * 24 * 30),
  SESSION_TTL_SECONDS: z.coerce
    .number()
    .int()
    .default(60 * 60 * 24 * 7),

  // Password recovery email. Docker Compose provides Mailpit locally.
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().int().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_SECURE: z.stringbool().default(false),
  MAIL_FROM: z.string().default("Admin Starter <noreply@example.com>"),
  APP_URL: z.url().default("http://localhost:3100"),

  // Admin media uses S3-compatible object storage.
  S3_ENDPOINT: z.string().optional(),
  S3_PUBLIC_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("starter"),
  S3_ACCESS_KEY_ID: z.string().default("starter-local"),
  S3_SECRET_ACCESS_KEY: z.string().default("starter-local-secret"),
  S3_FORCE_PATH_STYLE: z.stringbool().default(true),
  // Public media is served from the same origin as the website.
  S3_PUBLIC_URL: z.string().default("http://localhost:3100/starter"),

  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3100")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid server configuration:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
