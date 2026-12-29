import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 keeps its migration connection here, outside schema.prisma.
// Runtime database access uses the driver adapter in src/lib/prisma.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
