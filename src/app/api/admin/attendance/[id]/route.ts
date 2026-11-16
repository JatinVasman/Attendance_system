import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const updateSchema = z.object({
  checkIn: z.string().nullable().optional(),
  checkOut: z.string().nullable().optional(),
  status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "LEAVE", "HOLIDAY", "WEEKLY_OFF", "PENDING_REVIEW"]).optional(),
  remark: z.string().nullable().optional(),
  reason: z.string().min(1),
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

  const existing = await prisma.attendance.findUnique({ where: { id } });
  if (!existing) return apiError("Attendance record not found", 404);

  const { reason, ...updateFields } = result.data;
  const updateData: Record<string, unknown> = {};

  if ("checkIn" in updateFields) updateData.checkIn = updateFields.checkIn ? new Date(updateFields.checkIn) : null;
  if ("checkOut" in updateFields) updateData.checkOut = updateFields.checkOut ? new Date(updateFields.checkOut) : null;
  if ("status" in updateFields && updateFields.status) updateData.status = updateFields.status;
  if ("remark" in updateFields) updateData.remark = updateFields.remark;

  const updated = await prisma.attendance.update({ where: { id }, data: updateData });
  await logAudit({
    actorId: session.user.id,
    action: "EDIT_ATTENDANCE",
    targetId: id,
    oldValue: existing,
    newValue: updateData,
    reason,
  });

  return apiSuccess({ attendance: updated });
}

// Support PUT alias for frontend compatibility
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return PATCH(req, ctx);
}

// Support DELETE attendance record
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }

  const { id } = await params;
  const existing = await prisma.attendance.findUnique({ where: { id } });
  if (!existing) return apiError("Attendance record not found", 404);

  await prisma.attendance.delete({ where: { id } });
  await logAudit({
    actorId: session.user.id,
    action: "DELETE_ATTENDANCE",
    targetId: id,
    oldValue: existing,
  });

  return apiSuccess({ message: "Attendance record deleted successfully" });
}
