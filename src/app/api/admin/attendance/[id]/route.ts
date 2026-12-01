import { z } from "zod";
import { assertValidShift, attendanceFields } from "@/lib/admin-schemas";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok, parseBody } from "@/lib/http";

type Context = RouteContext<"/api/admin/attendance/[id]">;

const updateSchema = z.object({ ...attendanceFields, status: attendanceFields.status.optional() });
const deleteSchema = z.object({ reason: attendanceFields.reason });

async function findRecord(id: string) {
  const record = await prisma.attendance.findUnique({
    where: { id },
    include: { user: { select: { employeeCode: true } } },
  });
  if (!record) throw new HttpError(404, "Attendance record not found");
  return record;
}

export const PATCH = handler<Context>(async (req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const { reason, ...body } = await parseBody(req, updateSchema);
  const { user, ...existing } = await findRecord(id);

  const data = {
    ...(body.checkIn !== undefined ? { checkIn: body.checkIn ? new Date(body.checkIn) : null } : {}),
    ...(body.checkOut !== undefined ? { checkOut: body.checkOut ? new Date(body.checkOut) : null } : {}),
    ...(body.status ? { status: body.status } : {}),
    ...(body.remark !== undefined && body.remark !== existing.remark
      ? { remark: body.remark || null, remarkUpdatedAt: body.remark ? new Date() : null }
      : {}),
  };
  assertValidShift({ ...existing, ...data });

  const attendance = await prisma.$transaction(async (tx) => {
    const saved = await tx.attendance.update({ where: { id }, data });
    await logAudit(
      {
        actorId: admin.id,
        action: "EDIT_ATTENDANCE",
        targetId: id,
        oldValue: existing,
        newValue: { employeeCode: user.employeeCode, attendanceDate: existing.attendanceDate, ...data },
        reason,
      },
      tx
    );
    return saved;
  });
  return ok({ attendance });
});

export const DELETE = handler<Context>(async (req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const { reason } = await parseBody(req, deleteSchema);
  const { user, ...existing } = await findRecord(id);

  await prisma.$transaction(async (tx) => {
    await tx.attendance.delete({ where: { id } });
    await logAudit(
      {
        actorId: admin.id,
        action: "DELETE_ATTENDANCE",
        targetId: id,
        oldValue: { employeeCode: user.employeeCode, ...existing },
        reason,
      },
      tx
    );
  });
  return ok({ message: "Attendance record deleted" });
});
