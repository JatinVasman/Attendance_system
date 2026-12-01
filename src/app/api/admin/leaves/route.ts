import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok, pageArgs, pageMeta, pageSchema, parseQuery } from "@/lib/http";

const schema = pageSchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  userId: z.string().optional(),
});

export const GET = handler(async (req) => {
  await requireAdmin();
  const { status, userId, ...page } = parseQuery(req, schema);
  const where = { status, userId };
  const [leaves, total] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: {
        user: { select: { id: true, employeeCode: true, name: true } },
        reviewedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      ...pageArgs(page),
    }),
    prisma.leaveRequest.count({ where }),
  ]);
  return ok({ leaves, ...pageMeta(total, page) });
});
