import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";
import path from "path";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  // Guarantee DATABASE_URL is set to file: protocol to satisfy Prisma engine validation
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.startsWith("file:")) {
    process.env.DATABASE_URL = "file:./prisma/dev.db";
  }

  const isExplicitLocal = process.env.TARGET_DB === "local" || process.env.NODE_ENV === "test";
  const isTurso =
    !isExplicitLocal &&
    Boolean(
      process.env.TURSO_DATABASE_URL &&
      process.env.TURSO_AUTH_TOKEN &&
      process.env.TURSO_DATABASE_URL.startsWith("libsql://")
    );

  if (process.env.VERCEL && !isTurso) {
    console.error(
      "[db] TURSO_DATABASE_URL / TURSO_AUTH_TOKEN are not set. Falling back to a local file, which does not persist on Vercel."
    );
  }

  const url = isTurso
    ? process.env.TURSO_DATABASE_URL!
    : (process.env.DATABASE_URL?.startsWith("file:")
        ? process.env.DATABASE_URL
        : `file:${path.resolve(process.cwd(), "prisma/dev.db")}`);

  const client = createClient({
    url,
    authToken: isTurso ? process.env.TURSO_AUTH_TOKEN : undefined,
  });

  const adapter = new PrismaLibSQL(client);

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
