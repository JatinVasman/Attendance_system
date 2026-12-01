import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditAction } from "./audit-actions";
import { prisma } from "./db";

const SECRET_KEY = /password|token|secret/i;

/** Credentials must never reach the audit trail, even if a caller passes a raw request body. */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [
        key,
        SECRET_KEY.test(key) && typeof v === "string" ? "[redacted]" : redact(v),
      ])
    );
  }
  return value;
}

export function redactJson(json: string | null): string | null {
  if (!json) return json;
  try {
    return JSON.stringify(redact(JSON.parse(json)));
  } catch {
    return json;
  }
}

export async function logAudit(
  entry: {
    actorId: string;
    action: AuditAction;
    targetId?: string;
    oldValue?: unknown;
    newValue?: unknown;
    reason?: string;
  },
  db: PrismaClient | Prisma.TransactionClient = prisma
) {
  const { oldValue, newValue, ...rest } = entry;
  await db.auditLog.create({
    data: {
      ...rest,
      oldValue: oldValue === undefined ? null : JSON.stringify(redact(oldValue)),
      newValue: newValue === undefined ? null : JSON.stringify(redact(newValue)),
    },
  });
}
