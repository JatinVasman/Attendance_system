import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateDuration } from "@/lib/timezone";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const createSchema = z.object({
  userId: z.string().min(1, "Employee is required"),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  checkIn: z.string().nullable().optional(),
  checkOut: z.string().nullable().optional(),
  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "LEAVE", "HOLIDAY", "WEEKLY_OFF", "PENDING_REVIEW"]),
  remark: z.string().nullable().optional(),
  reason: z.string().min(1, "Reason is mandatory for manual entry"),
});

export async function GET(req: NextRequest) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void session;

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date");
  const month = searchParams.get("month");
  const userId = searchParams.get("userId");
  const status = searchParams.get("status");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (date) where.attendanceDate = date;
  if (month) where.attendanceDate = { gte: `${month}-01`, lte: `${month}-31` };
  if (userId) where.userId = userId;
  if (status) where.status = status;

  const [records, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      include: { user: { select: { id: true, employeeCode: true, name: true } } },
      orderBy: [{ attendanceDate: "desc" }, { createdAt: "desc" }],
      skip,
      take: limit,
    }),
    prisma.attendance.count({ where }),
  ]);

  const recordsWithDuration = records.map((r) => ({
    ...r,
    duration: r.checkIn && r.checkOut ? calculateDuration(r.checkIn, r.checkOut) : null,
  }));

  const totalPages = Math.ceil(total / limit) || 1;

  return apiSuccess({
    records: recordsWithDuration,
    attendances: recordsWithDuration,
    total,
    totalPages,
    page,
    limit,
  });
}

export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const result = createSchema.safeParse(body);
  if (!result.success) return apiError(result.error.issues[0]?.message || "Validation failed");

  const { userId, attendanceDate, checkIn, checkOut, status, remark, reason } = result.data;

  const existing = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId, attendanceDate } },
  });

  let attendance;
  if (existing) {
    attendance = await prisma.attendance.update({
      where: { id: existing.id },
      data: {
        checkIn: checkIn ? new Date(checkIn) : null,
        checkOut: checkOut ? new Date(checkOut) : null,
        status,
        remark: remark || null,
        remarkUpdatedAt: remark ? new Date() : undefined,
      },
      include: {
        user: { select: { id: true, employeeCode: true, name: true } },
      },
    });

    await logAudit({
      actorId: session.user.id,
      action: "EDIT_ATTENDANCE",
      targetId: attendance.id,
      oldValue: {
        checkIn: existing.checkIn,
        checkOut: existing.checkOut,
        status: existing.status,
        remark: existing.remark,
      },
      newValue: result.data,
      reason,
    });
  } else {
    attendance = await prisma.attendance.create({
      data: {
        userId,
        attendanceDate,
        checkIn: checkIn ? new Date(checkIn) : null,
        checkOut: checkOut ? new Date(checkOut) : null,
        status,
        remark: remark || null,
        remarkUpdatedAt: remark ? new Date() : undefined,
      },
      include: {
        user: { select: { id: true, employeeCode: true, name: true } },
      },
    });

    await logAudit({
      actorId: session.user.id,
      action: "CREATE_ATTENDANCE",
      targetId: attendance.id,
      newValue: result.data,
      reason,
    });
  }

  return apiSuccess({ attendance }, 201);
}
