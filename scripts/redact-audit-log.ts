/**
 * Earlier versions stored passwords set by admins in plain text inside audit log entries.
 * This removes them. Reports what it would do; pass --apply to write.
 */
import { targetDatabase } from "./load-env";
import { redactJson } from "../src/lib/audit";
import { prisma } from "../src/lib/db";

async function main() {
  const apply = process.argv.includes("--apply");
  console.log(`Database: ${targetDatabase()}`);

  const logs = await prisma.auditLog.findMany({ select: { id: true, oldValue: true, newValue: true, targetId: true } });
  const affected = logs.filter(
    (log) => redactJson(log.oldValue) !== log.oldValue || redactJson(log.newValue) !== log.newValue
  );
  if (apply) {
    for (const log of affected) {
      await prisma.auditLog.update({
        where: { id: log.id },
        data: { oldValue: redactJson(log.oldValue), newValue: redactJson(log.newValue) },
      });
    }
  }
  console.log(`${affected.length} of ${logs.length} entries ${apply ? "were redacted" : "contain credentials"}.`);

  const users = await prisma.user.findMany({
    where: { id: { in: affected.flatMap((log) => log.targetId ?? []) } },
    select: { employeeCode: true },
  });
  if (users.length > 0) {
    console.log(`Passwords to reset: ${users.map((u) => u.employeeCode).join(", ")}`);
  }
  if (!apply && affected.length > 0) console.log("Run again with --apply to redact them.");
}

main()
  .catch((error) => {
    console.error("Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
