import "./load-env";
import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";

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

  // Every migration so far only creates tables and indexes, so re-running them is harmless.
  const migrationsDir = path.resolve(process.cwd(), "prisma/migrations");
  const sqlContent = fs
    .readdirSync(migrationsDir)
    .sort()
    .map((name) => path.join(migrationsDir, name, "migration.sql"))
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.readFileSync(file, "utf8"))
    .join("\n");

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
    "travel_expenses",
    "work_sessions",
    "work_timers",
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
