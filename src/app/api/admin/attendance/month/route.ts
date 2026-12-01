import { z } from "zod";
import { loadDays } from "@/lib/attendance";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, monthSchema, ok, parseQuery } from "@/lib/http";
import { summarize } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { currentMonthIST, monthBounds } from "@/lib/time";

const schema = z.object({ month: monthSchema.optional(), userId: z.string("Choose an employee").min(1) });

/** One employee's month, exactly as they see it themselves. */
export const GET = handler(async (req) => {
  await requireAdmin();
  const { userId, month = currentMonthIST() } = parseQuery(req, schema);
  const employee = await prisma.user.findFirst({ where: { id: userId, role: "EMPLOYEE" }, select: { id: true } });
  if (!employee) throw new HttpError(404, "Employee not found");

  const policy = await getPolicy();
  const [entry] = await loadDays({ ...monthBounds(month), policy, now: new Date(), userId });
  return ok({
    month,
    user: entry.user,
    days: entry.days,
    summary: summarize(entry.days),
    fullDayHours: policy.fullDayHours,
  });
});
