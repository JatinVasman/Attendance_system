import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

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

function maskUrl(url: string): string {
  try {
    const parsed = new URL(url.replace("libsql://", "https://"));
    return `libsql://${parsed.hostname}`;
  } catch {
    return "libsql://[hidden]";
  }
}

async function main() {
  console.log("=================================================");
  console.log("  TURSO DATABASE CONNECTION VERIFICATION");
  console.log("=================================================");

  const url = process.env.TURSO_DATABASE_URL;
  const token = process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    console.error("❌ FAILED: TURSO_DATABASE_URL environment variable is not set.");
    process.exit(1);
  }

  if (!token) {
    console.error("❌ FAILED: TURSO_AUTH_TOKEN environment variable is not set.");
    process.exit(1);
  }

  const masked = maskUrl(url);
  console.log(`Target: ${masked}`);
  console.log("Testing raw LibSQL driver connection...");

  const rawClient = createClient({
    url,
    authToken: token,
  });

  try {
    const start = Date.now();
    const result = await rawClient.execute("SELECT 1 as test_connection;");
    const elapsed = Date.now() - start;

    if (!result.rows || result.rows.length === 0) {
      throw new Error("Query succeeded but returned no rows.");
    }
    console.log(`✔ LibSQL Client connection successful (${elapsed}ms).`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌ LibSQL Client connection failed: ${message}`);
    process.exit(1);
  }

  console.log("Testing Prisma Client with LibSQL adapter...");
  try {
    const adapter = new PrismaLibSQL(rawClient);
    const prisma = new PrismaClient({ adapter });

    const start = Date.now();
    const prismaResult = await prisma.$queryRaw<Array<{ result: bigint }>>`SELECT 1 as result;`;
    const elapsed = Date.now() - start;

    if (!prismaResult || prismaResult.length === 0) {
      throw new Error("Prisma query returned no rows.");
    }

    console.log(`✔ Prisma LibSQL adapter query successful (${elapsed}ms).`);
    await prisma.$disconnect();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌ Prisma LibSQL adapter verification failed: ${message}`);
    process.exit(1);
  }

  console.log("=================================================");
  console.log("✔ ALL TURSO VERIFICATIONS PASSED SUCCESSFULLY!");
  console.log("=================================================");
}

main().catch((err) => {
  console.error("Unexpected error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
