import { prisma } from "./db";

export async function logAudit({
  actorId,
  action,
  targetId,
  oldValue,
  newValue,
  reason,
}: {
  actorId: string;
  action: string;
  targetId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      targetId,
      oldValue: oldValue ? JSON.stringify(oldValue) : null,
      newValue: newValue ? JSON.stringify(newValue) : null,
      reason,
    },
  });
}
