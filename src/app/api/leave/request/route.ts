import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateSchema, handler, HttpError, ok, parseBody } from "@/lib/http";
import { LEAVE_TYPES, leaveWorkingDates, MAX_LEAVE_DAYS } from "@/lib/leaves";
import { getPolicy } from "@/lib/settings";
import { addDays, daySpan, todayIST } from "@/lib/time";

const BACKDATE_DAYS = 30;

const schema = z
  .object({
    startDate: dateSchema,
    endDate: dateSchema,
    leaveType: z.enum(LEAVE_TYPES),
    reason: z.string().trim().min(1, "Please give a reason").max(500),
  })
  .refine((d) => d.startDate <= d.endDate, "Start date must be on or before end date")
  .refine((d) => d.leaveType !== "HALF_DAY" || d.startDate === d.endDate, "A half day covers a single date")
  .refine((d) => daySpan(d.startDate, d.endDate) <= MAX_LEAVE_DAYS, `Leave cannot exceed ${MAX_LEAVE_DAYS} days`)
  .refine(
    (d) => d.startDate >= addDays(todayIST(), -BACKDATE_DAYS),
    `Leave can be backdated by at most ${BACKDATE_DAYS} days`
  );

export const POST = handler(async (req) => {
  const { user } = await requireEmployee();
  const data = await parseBody(req, schema);

  const working = await leaveWorkingDates(data.startDate, data.endDate, await getPolicy());
  if (working.length === 0) throw new HttpError(400, "The office is already closed on those dates");

  const leave = await prisma.$transaction(async (tx) => {
    const overlapping = await tx.leaveRequest.findFirst({
      where: {
        userId: user.id,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: { lte: data.endDate },
        endDate: { gte: data.startDate },
      },
    });
    if (overlapping) throw new HttpError(409, "You already have a leave request for this period");
    return tx.leaveRequest.create({ data: { userId: user.id, ...data } });
  });
  return ok({ leave, workingDays: working.length }, 201);
});
