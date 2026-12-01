import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok, pageArgs, pageMeta, pageSchema, parseQuery } from "@/lib/http";

const schema = pageSchema.extend({ search: z.string().trim().max(100).optional() });

export const GET = handler(async (req) => {
  const { user } = await requireEmployee();
  const query = parseQuery(req, schema);
  const where = {
    userId: user.id,
    remark: query.search ? { contains: query.search } : { not: null },
  };
  const [remarks, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      select: { id: true, attendanceDate: true, status: true, remark: true, remarkUpdatedAt: true },
      orderBy: { attendanceDate: "desc" },
      ...pageArgs(query),
    }),
    prisma.attendance.count({ where }),
  ]);
  return ok({ remarks, ...pageMeta(total, query) });
});
