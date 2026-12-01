import { z } from "zod";
import { findOpenShift } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok, parseBody } from "@/lib/http";
import { isPastRemarkDeadline } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { formatHour, todayIST } from "@/lib/time";

const schema = z.object({
  remark: z
    .string()
    .trim()
    .min(1, "Remark must be 1-1000 characters")
    .max(1000, "Remark must be 1-1000 characters"),
});

export const POST = handler(async (req) => {
  const { user } = await requireEmployee();
  const { remark } = await parseBody(req, schema);
  const now = new Date();
  const today = todayIST(now);

  const policy = await getPolicy();
  const open = await findOpenShift(user.id, now);
  // Someone still on last night's shift is writing about that shift, whatever the clock says.
  const overnight = open !== null && open.attendanceDate !== today;
  if (!overnight && isPastRemarkDeadline(now, policy)) {
    throw new HttpError(400, `The remark deadline (${formatHour(policy.remarkDeadlineHour)}) has passed for today`);
  }

  const attendanceDate = overnight ? open.attendanceDate : today;
  const attendance = await prisma.attendance.upsert({
    where: { userId_attendanceDate: { userId: user.id, attendanceDate } },
    update: { remark, remarkUpdatedAt: now },
    create: { userId: user.id, attendanceDate, remark, remarkUpdatedAt: now, status: "PENDING_REVIEW" },
  });
  return ok({ attendance });
});
