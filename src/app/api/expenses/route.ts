import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { expenseFields } from "@/lib/expense-schemas";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import { dateSchema, handler, HttpError, isUniqueViolation, monthSchema, ok, parseBody, parseQuery } from "@/lib/http";
import { currentMonthIST, monthBounds } from "@/lib/time";

const select = { id: true, date: true, amountPaise: true, description: true } as const;
const listSchema = z.object({ month: monthSchema.optional() });

export const GET = handler(async (req) => {
  const { user } = await requireEmployee();
  const month = parseQuery(req, listSchema).month ?? currentMonthIST();
  const { start, end } = monthBounds(month);
  const expenses = await prisma.travelExpense.findMany({
    where: { userId: user.id, date: { gte: start, lte: end } },
    select,
    orderBy: { date: "desc" },
  });
  return ok({ month, expenses, totalPaise: expenses.reduce((sum, e) => sum + e.amountPaise, 0) });
});

const createSchema = z.object({
  date: dateSchema.refine(
    (date) => canEditEntry(date),
    `Choose a date within the last ${ENTRY_WINDOW_DAYS} days`
  ),
  ...expenseFields,
});

export const POST = handler(async (req) => {
  const { user } = await requireEmployee();
  const { date, amount, description } = await parseBody(req, createSchema);
  try {
    const expense = await prisma.travelExpense.create({
      data: { userId: user.id, date, amountPaise: amount, description },
      select,
    });
    return ok({ expense }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "You already have an expense for this day. Edit it instead.");
    throw error;
  }
});
