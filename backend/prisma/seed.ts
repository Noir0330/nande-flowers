import { SYSTEM_ROLES } from "@starter/contracts";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/modules/auth/passwordService";

async function main() {
  const role = await prisma.role.upsert({
    where: { name: "admin" },
    update: { isSystem: true },
    create: { name: "admin", isSystem: true, permissions: [...SYSTEM_ROLES.admin.permissions] },
  });
  await prisma.branch.upsert({
    where: { name: "Main branch" },
    update: {},
    create: { name: "Main branch" },
  });
  for (const number of [1, 2]) {
    const email = process.env[`SEED_ADMIN_${number}_EMAIL`];
    const password = process.env[`SEED_ADMIN_${number}_PASSWORD`];
    if (!email || !password) {
      if (process.env.NODE_ENV === "production")
        throw new Error(
          `SEED_ADMIN_${number}_EMAIL and SEED_ADMIN_${number}_PASSWORD are required`,
        );
      continue;
    }
    if (password.length < 14)
      throw new Error(`SEED_ADMIN_${number}_PASSWORD must have at least 14 characters`);
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!existing)
      await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: `Admin ${number}`,
          passwordHash: await hashPassword(password),
          status: "ACTIVE",
          roleId: role.id,
        },
      });
    // Existing accounts and permissions are intentionally preserved on deployment.
  }
  console.log("Starter roles, branch and configured administrators are ready.");
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
