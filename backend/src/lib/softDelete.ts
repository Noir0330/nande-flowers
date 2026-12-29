import { Prisma } from "@/generated/prisma/client";

const SOFT_DELETE_MODELS = new Set<string>(["User"]);

type WhereArgs = { where?: Record<string, unknown> };

const notDeleted = <T extends WhereArgs>(args: T): T => ({
  ...args,
  where: { ...args.where, deletedAt: null },
});

export const softDeleteExtension = Prisma.defineExtension({
  name: "softDelete",
  query: {
    $allModels: {
      findMany({ model, args, query }) {
        return query(SOFT_DELETE_MODELS.has(model) ? notDeleted(args) : args);
      },
      findFirst({ model, args, query }) {
        return query(SOFT_DELETE_MODELS.has(model) ? notDeleted(args) : args);
      },
      count({ model, args, query }) {
        return query(SOFT_DELETE_MODELS.has(model) ? notDeleted(args) : args);
      },
    },
  },
});
