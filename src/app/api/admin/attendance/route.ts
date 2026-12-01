import { z } from "zod";
import { assertValidShift, attendanceFields } from "@/lib/admin-schemas";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  dateSchema,
  handler,
  HttpError,
  monthSchema,
  ok,
  pageArgs,
  pageMeta,
  pageSchema,
  parseBody,
  parseQuery,
} from "@/lib/http";
import { ATTENDANCE_STATUSES, deriveDay, MAX_SHIFT_HOURS } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { istDateOf, monthBounds } from "@/lib/time";

const listSchema = pageSchema.extend({
  date: dateSchema.optional(),
  month: monthSchema.optional(),
  userId: z.string().optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  issue: z.enum(["missing_checkout"]).optional(),
});

export const GET = handler(async (req) => {
  await requireAdmin();
  const query = parseQuery(req, listSchema);
  const now = new Date();

  const month = query.month ? monthBounds(query.month) : null;
  const where = {
    ...(query.date
      ? { attendanceDate: query.date }
      : month
        ? { attendanceDate: { gte: month.start, lte: month.end } }
        : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.issue
      ? { checkOut: null, checkIn: { lte: new Date(now.getTime() - MAX_SHIFT_HOURS * 3_600_000) } }
      : {}),
  };

  const [policy, records, total] = await Promise.all([
    getPolicy(),
    prisma.attendance.findMany({
      where,
      include: { user: { select: { id: true, employeeCode: true, name: true, createdAt: true } } },
      orderBy: [{ attendanceDate: "desc" }, { createdAt: "desc" }],
      ...pageArgs(query),
    }),
    prisma.attendance.count({ where }),
  ]);

  return ok({
    records: records.map((record) => ({
      ...deriveDay({
        date: record.attendanceDate,
        record,
        policy,
        joinedOn: istDateOf(record.user.createdAt),
        now,
      }),
      user: { id: record.user.id, employeeCode: record.user.employeeCode, name: record.user.name },
    })),
    ...pageMeta(total, query),
  });
});

const createSchema = z.object({
  userId: z.string().min(1, "Choose an employee"),
  attendanceDate: dateSchema,
  ...attendanceFields,
});

/** Adds a record, or replaces the one already there for that employee and day. */
export const POST = handler(async (req) => {
  const { user: admin } = await requireAdmin();
  const { userId, attendanceDate, reason, ...body } = await parseBody(req, createSchema);

  const employee = await prisma.user.findUnique({ where: { id: userId } });
  if (!employee || employee.role !== "EMPLOYEE") throw new HttpError(404, "Employee not found");

  const key = { userId_attendanceDate: { userId, attendanceDate } };
  const existing = await prisma.attendance.findUnique({ where: key });
  const data = {
    checkIn: body.checkIn ? new Date(body.checkIn) : null,
    checkOut: body.checkOut ? new Date(body.checkOut) : null,
    status: body.status,
    // Leaving the remark blank must not erase what the employee wrote.
    ...(body.remark ? { remark: body.remark, remarkUpdatedAt: new Date() } : {}),
  };
  assertValidShift({ attendanceDate, ...data });

  const attendance = await prisma.$transaction(async (tx) => {
    const saved = await tx.attendance.upsert({
      where: key,
      update: data,
      create: { userId, attendanceDate, ...data },
      include: { user: { select: { id: true, employeeCode: true, name: true } } },
    });
    await logAudit(
      {
        actorId: admin.id,
        action: existing ? "EDIT_ATTENDANCE" : "CREATE_ATTENDANCE",
        targetId: saved.id,
        oldValue: existing ?? undefined,
        newValue: { employeeCode: employee.employeeCode, attendanceDate, ...data },
        reason,
      },
      tx
    );
    return saved;
  });
  return ok({ attendance, replaced: Boolean(existing) }, 201);
});
