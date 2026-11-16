import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const empHash = await bcrypt.hash("Employee@123", 12);

  for (const [code, name] of [["EMP001", "Alice Johnson"], ["EMP002", "Bob Smith"]]) {
    await prisma.user.upsert({
      where: { employeeCode: code },
      update: {},
      create: {
        employeeCode: code,
        name,
        passwordHash: empHash,
        role: "EMPLOYEE",
        mustChangePassword: false,
      },
    });
  }

  console.log("Test employees seeded: EMP001 (Alice Johnson), EMP002 (Bob Smith)");
  console.log("Password for both: Employee@123");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
