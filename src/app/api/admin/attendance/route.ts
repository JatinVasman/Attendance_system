import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateDuration } from "@/lib/timezone";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const createSchema = z.object({
  userId: z.string(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "LEAVE", "HOLIDAY", "WEEKLY_OFF", "PENDING_REVIEW"]),
  remark: z.string().optional(),
  reason: z.string().min(1),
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

  return apiSuccess({ records: recordsWithDuration, total, page, limit });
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
    return apiError("Invalid request");
  }

  const result = createSchema.safeParse(body);
  if (!result.success) return apiError(result.error.issues[0]?.message || "Validation failed");

  const { userId, attendanceDate, checkIn, checkOut, status, remark, reason } = result.data;

  const existing = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId, attendanceDate } },
  });
  if (existing) return apiError("Attendance already exists for this employee and date");

  const attendance = await prisma.attendance.create({
    data: {
      userId,
      attendanceDate,
      checkIn: checkIn ? new Date(checkIn) : null,
      checkOut: checkOut ? new Date(checkOut) : null,
      status,
      remark,
    },
  });

  await logAudit({
    actorId: session.user.id,
    action: "CREATE_ATTENDANCE",
    targetId: attendance.id,
    newValue: result.data,
    reason,
  });

  return apiSuccess({ attendance }, 201);
}
