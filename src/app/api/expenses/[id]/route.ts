import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { expenseFields } from "@/lib/expense-schemas";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import { handler, HttpError, ok, parseBody } from "@/lib/http";

type Context = RouteContext<"/api/expenses/[id]">;

/** Looks only among the employee's own expenses, so other people's are simply not found. */
async function findEditable(id: string, userId: string) {
  const expense = await prisma.travelExpense.findFirst({ where: { id, userId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  if (!canEditEntry(expense.date)) {
    throw new HttpError(400, `Expenses older than ${ENTRY_WINDOW_DAYS} days can no longer be changed`);
  }
  return expense;
}

export const PATCH = handler<Context>(async (req, { params }) => {
  const { user } = await requireEmployee();
  const { id } = await params;
  const { amount, description } = await parseBody(req, z.object(expenseFields));
  await findEditable(id, user.id);
  const expense = await prisma.travelExpense.update({
    where: { id },
    data: { amountPaise: amount, description },
    select: { id: true, date: true, amountPaise: true, description: true },
  });
  return ok({ expense });
});

export const DELETE = handler<Context>(async (_req, { params }) => {
  const { user } = await requireEmployee();
  const { id } = await params;
  await findEditable(id, user.id);
  await prisma.travelExpense.delete({ where: { id } });
  return ok({ message: "Expense deleted" });
});
