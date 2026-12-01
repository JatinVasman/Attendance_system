/**
 * Import this FIRST in any script. Imports run before the rest of a file, so loading .env in
 * the script body would be too late for src/lib/db.ts, which picks its database on import.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

export function targetDatabase(): string {
  const url = process.env.TURSO_DATABASE_URL;
  const local = process.env.TARGET_DB === "local";
  if (!local && url?.startsWith("libsql://") && process.env.TURSO_AUTH_TOKEN) {
    return `Turso (${new URL(url.replace("libsql://", "https://")).hostname})`;
  }
  return `local file (${process.env.DATABASE_URL ?? "file:./prisma/dev.db"})`;
}
