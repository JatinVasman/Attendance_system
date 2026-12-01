import { targetDatabase } from "./load-env";
import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";

async function main() {
  console.log(`Database: ${targetDatabase()}`);

  const existing = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (existing) {
    console.log(`An admin account already exists (${existing.employeeCode}). Nothing changed.`);
    return;
  }

  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Set ADMIN_INITIAL_PASSWORD (at least 8 characters) in .env first.");
  }

  await prisma.user.create({
    data: {
      employeeCode: "ADMIN001",
      name: "System Administrator",
      passwordHash: await hashPassword(password),
      role: "ADMIN",
      mustChangePassword: true,
    },
  });
  console.log("Created ADMIN001. The password from ADMIN_INITIAL_PASSWORD must be changed at first sign-in.");
}

main()
  .catch((error) => {
    console.error("Admin seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
