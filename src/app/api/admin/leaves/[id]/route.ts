import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const updateSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]),
  adminComment: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request");
  }

  const result = updateSchema.safeParse(body);
  if (!result.success) return apiError(result.error.issues[0]?.message || "Validation failed");

  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave) return apiError("Leave request not found", 404);
  if (leave.status !== "PENDING") return apiError("Only pending leaves can be reviewed");

  const updated = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: result.data.status,
      adminComment: result.data.adminComment,
      reviewedById: session.user.id,
      reviewedAt: new Date(),
    },
  });

  // On approval: mark attendance dates as LEAVE
  if (result.data.status === "APPROVED") {
    const start = new Date(leave.startDate);
    const end = new Date(leave.endDate);
    const dates: string[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      dates.push(d.toISOString().split("T")[0]);
    }
    for (const date of dates) {
      await prisma.attendance.upsert({
        where: { userId_attendanceDate: { userId: leave.userId, attendanceDate: date } },
        update: { status: "LEAVE" },
        create: { userId: leave.userId, attendanceDate: date, status: "LEAVE" },
      });
    }
  }

  await logAudit({
    actorId: session.user.id,
    action: `${result.data.status}_LEAVE`,
    targetId: id,
    oldValue: { status: leave.status },
    newValue: result.data,
  });

  return apiSuccess({ leave: updated });
}

// Support PUT alias for frontend compatibility
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return PATCH(req, ctx);
}
