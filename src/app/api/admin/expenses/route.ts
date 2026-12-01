import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, monthSchema, ok, pageArgs, pageMeta, pageSchema, parseQuery } from "@/lib/http";
import { currentMonthIST, monthBounds } from "@/lib/time";

const schema = pageSchema.extend({ month: monthSchema.optional(), userId: z.string().optional() });

export const GET = handler(async (req) => {
  await requireAdmin();
  const { month = currentMonthIST(), userId, ...page } = parseQuery(req, schema);
  const { start, end } = monthBounds(month);
  const where = { date: { gte: start, lte: end }, userId };
  const user = { select: { id: true, employeeCode: true, name: true } };

  const [expenses, groups] = await Promise.all([
    prisma.travelExpense.findMany({
      where,
      select: { id: true, date: true, amountPaise: true, description: true, user },
      orderBy: [{ date: "desc" }, { user: { employeeCode: "asc" } }],
      ...pageArgs(page),
    }),
    prisma.travelExpense.groupBy({ by: ["userId"], where, _sum: { amountPaise: true }, _count: true }),
  ]);

  const users = await prisma.user.findMany({ where: { id: { in: groups.map((g) => g.userId) } }, ...user });
  const byId = new Map(users.map((u) => [u.id, u]));
  const people = groups
    .flatMap((g) => {
      const person = byId.get(g.userId);
      return person ? [{ user: person, days: g._count, totalPaise: g._sum.amountPaise ?? 0 }] : [];
    })
    .sort((a, b) => b.totalPaise - a.totalPaise);

  return ok({
    month,
    expenses,
    people,
    totalPaise: groups.reduce((sum, g) => sum + (g._sum.amountPaise ?? 0), 0),
    ...pageMeta(groups.reduce((sum, g) => sum + g._count, 0), page),
  });
});
