import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok, parseBody } from "@/lib/http";
import { parsePolicy, type SettingKey } from "@/lib/policy";
import { getRawSettings } from "@/lib/settings";
import { parseClock } from "@/lib/time";

export const GET = handler(async () => {
  await requireAdmin();
  return ok({ settings: await getRawSettings() });
});

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time such as 09:30");
const between = (label: string, min: number, max: number) =>
  z.string().refine((v) => v.trim() !== "" && Number(v) >= min && Number(v) <= max, `${label} must be between ${min} and ${max}`);

const schema = z
  .object({
    officeName: z.string().trim().min(1, "Office name is required").max(100),
    officeStartTime: clock,
    officeEndTime: clock,
    weeklyOffDays: z.string().regex(/^([0-6](,[0-6])*)?$/, "Invalid weekly off days"),
    lateGraceMinutes: between("Grace period", 0, 240),
    halfDayHours: between("Half-day hours", 0.5, 12),
    fullDayHours: between("Full-day hours", 1, 16),
    remarkDeadlineHour: between("Remark deadline", 1, 24),
    autoStatusEnabled: z.enum(["true", "false"]),
  })
  .partial()
  .strict();

export const PATCH = handler(async (req) => {
  const { user: admin } = await requireAdmin();
  const updates = await parseBody(req, schema);
  const current = await getRawSettings();
  const policy = parsePolicy({ ...current, ...updates });
  if (policy.halfDayHours >= policy.fullDayHours) {
    throw new HttpError(400, "Half-day hours must be less than full-day hours");
  }
  if (parseClock(policy.officeStartTime) === parseClock(policy.officeEndTime)) {
    throw new HttpError(400, "Office start and end time cannot be the same");
  }

  const changed = (Object.entries(updates) as [SettingKey, string][]).filter(([k, v]) => current[k] !== v);
  if (changed.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const [key, value] of changed) {
        await tx.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
      }
      await logAudit(
        {
          actorId: admin.id,
          action: "UPDATE_SETTINGS",
          oldValue: Object.fromEntries(changed.map(([key]) => [key, current[key]])),
          newValue: Object.fromEntries(changed),
        },
        tx
      );
    });
  }
  return ok({ settings: await getRawSettings() });
});
