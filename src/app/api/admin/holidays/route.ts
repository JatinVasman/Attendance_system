import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateSchema, handler, HttpError, ok, parseBody, parseQuery } from "@/lib/http";
import { todayIST } from "@/lib/time";

const listSchema = z.object({ year: z.string().regex(/^\d{4}$/, "Invalid year").optional() });

export const GET = handler(async (req) => {
  await requireAdmin();
  const year = parseQuery(req, listSchema).year ?? todayIST().slice(0, 4);
  const holidays = await prisma.holiday.findMany({
    where: { date: { gte: `${year}-01-01`, lte: `${year}-12-31` } },
    orderBy: { date: "asc" },
  });
  return ok({ year, holidays });
});

const createSchema = z.object({
  date: dateSchema,
  name: z.string().trim().min(1, "Name is required").max(100),
  type: z.enum(["PUBLIC", "OPTIONAL"]).default("PUBLIC"),
});

export const POST = handler(async (req) => {
  const { user: admin } = await requireAdmin();
  const data = await parseBody(req, createSchema);
  if (await prisma.holiday.findUnique({ where: { date: data.date } })) {
    throw new HttpError(409, "There is already a holiday on this date");
  }
  const holiday = await prisma.holiday.create({ data });
  await logAudit({ actorId: admin.id, action: "CREATE_HOLIDAY", targetId: holiday.id, newValue: data });
  return ok({ holiday }, 201);
});
