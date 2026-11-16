import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";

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
  console.log("  TURSO SCHEMA SYNCHRONIZATION");
  console.log("=================================================");

  const url = process.env.TURSO_DATABASE_URL;
  const token = process.env.TURSO_AUTH_TOKEN;

  if (!url || !token) {
    console.error("❌ FAILED: Both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured.");
    process.exit(1);
  }

  const masked = maskUrl(url);
  console.log(`Target: ${masked}`);
  console.log("Applying schema DDL to Turso cloud database...");

  const migrationPath = path.resolve(process.cwd(), "prisma/migrations/20261116062143_init/migration.sql");
  if (!fs.existsSync(migrationPath)) {
    console.error(`❌ Migration file not found at: ${migrationPath}`);
    process.exit(1);
  }

  const sqlContent = fs.readFileSync(migrationPath, "utf8");

  // Split into individual statements
  const statements = sqlContent
    .split(";")
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const client = createClient({ url, authToken: token });

  console.log(`Executing ${statements.length} schema DDL statements...`);

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      await client.execute(stmt);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("already exists")) {
        console.log(`  [${i + 1}/${statements.length}] (already exists)`);
      } else {
        console.error(`❌ Error on statement ${i + 1}: ${msg}`);
        console.error(`SQL: ${stmt}`);
        process.exit(1);
      }
    }
  }

  console.log("✔ DDL statements executed.");

  // Verify tables
  const expectedTables = [
    "users",
    "attendances",
    "leave_requests",
    "sessions",
    "holidays",
    "audit_logs",
    "settings",
  ];

  console.log("Verifying tables in Turso cloud database...");
  const tablesResult = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
  );
  const createdTables = tablesResult.rows.map(r => String(r.name));

  for (const table of expectedTables) {
    if (createdTables.includes(table)) {
      console.log(`  ✔ Table '${table}' verified.`);
    } else {
      console.error(`  ❌ Missing table '${table}'.`);
      process.exit(1);
    }
  }

  // Verify indexes
  const indexesResult = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%';"
  );
  const createdIndexes = indexesResult.rows.map(r => String(r.name));
  console.log(`✔ Verified ${createdTables.length} tables and ${createdIndexes.length} indexes in Turso.`);

  console.log("=================================================");
  console.log("✔ TURSO SCHEMA SYNCHRONIZATION COMPLETE!");
  console.log("=================================================");
}

main().catch((err) => {
  console.error("Unexpected error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
