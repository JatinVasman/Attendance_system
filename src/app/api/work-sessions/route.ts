import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import { dateSchema, handler, monthSchema, ok, parseBody, parseQuery } from "@/lib/http";
import { currentMonthIST, minutesBetween, monthBounds } from "@/lib/time";
import { checkedTimes, sessionFields, sessionSelect } from "@/lib/work-session-store";

const listSchema = z.object({ month: monthSchema.optional() });

export const GET = handler(async (req) => {
  const { user } = await requireEmployee();
  const month = parseQuery(req, listSchema).month ?? currentMonthIST();
  const { start, end } = monthBounds(month);
  const sessions = await prisma.workSession.findMany({
    where: { userId: user.id, date: { gte: start, lte: end } },
    select: sessionSelect,
    orderBy: { startAt: "desc" },
  });
  return ok({
    month,
    sessions,
    totalMinutes: sessions.reduce((sum, s) => sum + minutesBetween(s.startAt, s.endAt), 0),
  });
});

const createSchema = z.object({
  date: dateSchema.refine((date) => canEditEntry(date), `Choose a date within the last ${ENTRY_WINDOW_DAYS} days`),
  ...sessionFields,
});

export const POST = handler(async (req) => {
  const { user } = await requireEmployee();
  const { date, start, end, description } = await parseBody(req, createSchema);
  const session = await prisma.$transaction(async (tx) => {
    const times = await checkedTimes(tx, { userId: user.id, date, start, end });
    return tx.workSession.create({ data: { userId: user.id, date, description, ...times }, select: sessionSelect });
  });
  return ok({ session }, 201);
});
