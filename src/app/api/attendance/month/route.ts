import { z } from "zod";
import { loadDays } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { handler, monthSchema, ok, parseQuery } from "@/lib/http";
import { summarize } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { currentMonthIST, monthBounds } from "@/lib/time";

const schema = z.object({ month: monthSchema.optional() });

export const GET = handler(async (req) => {
  const { user } = await requireEmployee();
  const now = new Date();
  const month = parseQuery(req, schema).month ?? currentMonthIST(now);
  const policy = await getPolicy();
  const [entry] = await loadDays({ ...monthBounds(month), policy, now, userId: user.id });
  return ok({ month, days: entry.days, summary: summarize(entry.days), fullDayHours: policy.fullDayHours });
});
