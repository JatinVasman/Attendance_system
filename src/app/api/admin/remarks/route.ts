import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateSchema, handler, ok, pageArgs, pageMeta, pageSchema, parseQuery } from "@/lib/http";

const schema = pageSchema.extend({
  date: dateSchema.optional(),
  userId: z.string().optional(),
  search: z.string().trim().max(100).optional(),
});

export const GET = handler(async (req) => {
  await requireAdmin();
  const { date, userId, search, ...page } = parseQuery(req, schema);
  const where = {
    remark: search ? { contains: search } : { not: null },
    attendanceDate: date,
    userId,
  };
  const [remarks, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      select: {
        id: true,
        attendanceDate: true,
        remark: true,
        remarkUpdatedAt: true,
        user: { select: { id: true, employeeCode: true, name: true } },
      },
      orderBy: [{ attendanceDate: "desc" }, { remarkUpdatedAt: "desc" }],
      ...pageArgs(page),
    }),
    prisma.attendance.count({ where }),
  ]);
  return ok({ remarks, ...pageMeta(total, page) });
});
