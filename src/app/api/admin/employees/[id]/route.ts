import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateTempPassword } from "@/lib/employee-id";
import { handler, HttpError, ok, parseBody, passwordSchema } from "@/lib/http";
import { hashPassword } from "@/lib/password";

type Context = RouteContext<"/api/admin/employees/[id]">;

const updateSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100).optional(),
    role: z.enum(["ADMIN", "EMPLOYEE"]).optional(),
    isActive: z.boolean().optional(),
    resetPassword: z.boolean().optional(),
    newPassword: passwordSchema.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

async function findUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new HttpError(404, "User not found");
  return user;
}

export const PATCH = handler<Context>(async (req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const { resetPassword, newPassword, ...fields } = await parseBody(req, updateSchema);
  const user = await findUser(id);

  const resetting = Boolean(resetPassword || newPassword);
  if (user.id === admin.id) {
    if (fields.role === "EMPLOYEE") throw new HttpError(400, "You cannot remove your own admin access");
    if (fields.isActive === false) throw new HttpError(400, "You cannot deactivate your own account");
    if (resetting) throw new HttpError(400, "Change your own password from the Account page");
  }

  const tempPassword = resetting ? (newPassword ?? generateTempPassword()) : undefined;
  const passwordHash = tempPassword ? await hashPassword(tempPassword) : undefined;
  const changed = Object.fromEntries(
    Object.entries(fields).filter(([key, value]) => value !== undefined && value !== user[key as keyof typeof user])
  );
  const before = Object.fromEntries(Object.keys(changed).map((key) => [key, user[key as keyof typeof user]]));

  const employee = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: { ...fields, ...(passwordHash ? { passwordHash, mustChangePassword: true } : {}) },
      select: {
        id: true,
        employeeCode: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });
    // New password, new role or deactivation: existing sign-ins are no longer valid.
    if (resetting || "role" in changed || changed.isActive === false) {
      await tx.session.deleteMany({ where: { userId: id } });
    }
    if (Object.keys(changed).length > 0) {
      await logAudit(
        { actorId: admin.id, action: "UPDATE_EMPLOYEE", targetId: id, oldValue: before, newValue: changed },
        tx
      );
    }
    if (resetting) {
      await logAudit(
        {
          actorId: admin.id,
          action: "RESET_PASSWORD",
          targetId: id,
          newValue: { employeeCode: user.employeeCode },
        },
        tx
      );
    }
    return updated;
  });
  return ok({ employee, ...(tempPassword ? { tempPassword } : {}) });
});

export const DELETE = handler<Context>(async (_req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const user = await findUser(id);
  if (user.id === admin.id) throw new HttpError(400, "You cannot delete your own account");

  // The audit trail must outlive the people in it.
  if ((await prisma.auditLog.count({ where: { actorId: id } })) > 0) {
    throw new HttpError(409, "This account has audit history and cannot be deleted. Deactivate it instead.");
  }

  await prisma.$transaction(async (tx) => {
    const attendance = await tx.attendance.deleteMany({ where: { userId: id } });
    const leaves = await tx.leaveRequest.deleteMany({ where: { userId: id } });
    const expenses = await tx.travelExpense.deleteMany({ where: { userId: id } });
    const extraHours = await tx.workSession.deleteMany({ where: { userId: id } });
    await tx.workTimer.deleteMany({ where: { userId: id } });
    await tx.session.deleteMany({ where: { userId: id } });
    await tx.leaveRequest.updateMany({ where: { reviewedById: id }, data: { reviewedById: null } });
    await tx.user.delete({ where: { id } });
    await logAudit(
      {
        actorId: admin.id,
        action: "DELETE_EMPLOYEE",
        targetId: id,
        oldValue: {
          employeeCode: user.employeeCode,
          name: user.name,
          role: user.role,
          attendanceRecords: attendance.count,
          leaveRequests: leaves.count,
          travelExpenses: expenses.count,
          extraHourEntries: extraHours.count,
        },
      },
      tx
    );
  });
  return ok({ message: `${user.employeeCode} deleted` });
});
