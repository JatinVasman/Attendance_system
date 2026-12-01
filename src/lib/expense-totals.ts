import { prisma } from "./db";

/** Total paise per employee for a date range; employees without expenses are left out. */
export async function expenseTotals({ start, end, userId }: { start: string; end: string; userId?: string }) {
  const groups = await prisma.travelExpense.groupBy({
    by: ["userId"],
    where: { date: { gte: start, lte: end }, userId },
    _sum: { amountPaise: true },
  });
  return new Map(groups.map((g) => [g.userId, g._sum.amountPaise ?? 0]));
}
