import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";
import { softDeleteExtension } from "./softDelete";

// Share one Prisma instance and connection pool across the API process.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

const createBaseClient = () =>
  new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

const createClient = () => createBaseClient().$extends(softDeleteExtension);

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createClient>;
  prismaUnfiltered?: ReturnType<typeof createBaseClient>;
};

export const prisma = globalForPrisma.prisma ?? createClient();

export const prismaUnfiltered = globalForPrisma.prismaUnfiltered ?? createBaseClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUnfiltered = prismaUnfiltered;
}
