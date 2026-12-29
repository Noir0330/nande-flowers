import path from "node:path";
import { defineConfig } from "vitest/config";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL?.replace(/\/starter(?=\?|$)/, "/starter_test") ??
  "postgresql://starter:test@localhost:5434/starter_test?schema=public";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.ts"],
    // Scrypt intentionally uses substantial CPU and memory, so allow slow CI workers.
    testTimeout: 30_000,
    // Integration files share one test database and must run sequentially.
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      SESSION_SECRET: "test-secret-at-least-32-characters-long",
      CORS_ORIGINS: "http://localhost:3100",
    },
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
});
