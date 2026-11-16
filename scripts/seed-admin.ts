import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnv();

function getMaskedTarget(): string {
  const tursoUrl = process.env.TURSO_DATABASE_URL;
  if (tursoUrl && tursoUrl.startsWith("libsql://")) {
    try {
      const parsed = new URL(tursoUrl.replace("libsql://", "https://"));
      return `Turso Cloud (libsql://${parsed.hostname})`;
    } catch {
      return "Turso Cloud";
    }
  }
  return "Local SQLite (dev.db)";
}

async function main() {
  console.log("=================================================");
  console.log("  ADMINISTRATOR INITIAL SEED");
  console.log("=================================================");
  console.log(`Target Database: ${getMaskedTarget()}`);

  const existingAdmin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true, employeeCode: true, name: true, createdAt: true },
  });

  if (existingAdmin) {
    console.log(`ℹ Admin account already exists: [${existingAdmin.employeeCode}] ${existingAdmin.name}`);
    console.log("  No changes made. Existing password was preserved.");
    console.log("=================================================");
    await prisma.$disconnect();
    return;
  }

  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || "Admin@123456";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.create({
    data: {
      employeeCode: "ADMIN001",
      name: "System Administrator",
      passwordHash,
      role: "ADMIN",
      mustChangePassword: false,
    },
    select: { id: true, employeeCode: true, name: true, createdAt: true },
  });

  console.log("✔ Admin account created successfully!");
  console.log(`  ID / Code : ${admin.employeeCode}`);
  console.log(`  Name      : ${admin.name}`);
  console.log("  Password  : [Configured via ADMIN_INITIAL_PASSWORD]");
  console.log("=================================================");

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error("❌ Admin seed failed:", e instanceof Error ? e.message : String(e));
  await prisma.$disconnect();
  process.exit(1);
});
