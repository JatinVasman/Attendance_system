import { z } from "zod";
import { redactJson } from "@/lib/audit";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok, pageArgs, pageMeta, pageSchema, parseQuery } from "@/lib/http";

const schema = pageSchema.extend({
  action: z.enum(AUDIT_ACTIONS).optional(),
  actorId: z.string().optional(),
  targetId: z.string().optional(),
});

export const GET = handler(async (req) => {
  await requireAdmin();
  const { action, actorId, targetId, ...page } = parseQuery(req, schema);
  const where = { action, actorId, targetId };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { employeeCode: true, name: true } } },
      orderBy: { createdAt: "desc" },
      ...pageArgs(page),
    }),
    prisma.auditLog.count({ where }),
  ]);
  return ok({
    // Entries written by older versions may still hold passwords, so redact on the way out too.
    logs: logs.map((log) => ({
      ...log,
      oldValue: redactJson(log.oldValue),
      newValue: redactJson(log.newValue),
    })),
    ...pageMeta(total, page),
  });
});
