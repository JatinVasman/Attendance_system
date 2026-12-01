import { targetDatabase } from "./load-env";
import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";

/** Sample employees with a known password. Local databases only. */
async function main() {
  console.log(`Database: ${targetDatabase()}`);
  if (!targetDatabase().startsWith("local")) {
    throw new Error("Refusing to add accounts with a public password to a hosted database. Use npm run seed:test.");
  }

  const passwordHash = await hashPassword("Employee@123");
  for (const [employeeCode, name] of [
    ["EMP001", "Alice Johnson"],
    ["EMP002", "Bob Smith"],
  ]) {
    await prisma.user.upsert({
      where: { employeeCode },
      update: {},
      create: { employeeCode, name, passwordHash, role: "EMPLOYEE", mustChangePassword: false },
    });
  }
  console.log("Sample employees ready: EMP001 and EMP002, password Employee@123");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
