import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/employee-id";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const updateSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    role: z.enum(["ADMIN", "EMPLOYEE"]).optional(),
    isActive: z.boolean().optional(),
    resetPassword: z.boolean().optional(),
    newPassword: z.string().min(6).optional(),
    password: z.string().min(6).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "At least one field required" });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void session;

  const { id } = await params;
  const employee = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      employeeCode: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!employee) return apiError("User not found", 404);
  return apiSuccess({ employee });
}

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

  const employee = await prisma.user.findUnique({ where: { id } });
  if (!employee) return apiError("User not found", 404);

  // Prevent self-demotion or self-deactivation
  if (employee.id === session.user.id) {
    if (result.data.role === "EMPLOYEE") {
      return apiError("You cannot revoke your own administrator status", 400);
    }
    if (result.data.isActive === false) {
      return apiError("You cannot deactivate your own administrator account", 400);
    }
  }

  const oldValue = { name: employee.name, role: employee.role, isActive: employee.isActive };
  const updateData: Record<string, unknown> = {};
  let tempPassword: string | undefined;

  if (result.data.name !== undefined) updateData.name = result.data.name;
  if (result.data.role !== undefined) updateData.role = result.data.role;
  if (result.data.isActive !== undefined) updateData.isActive = result.data.isActive;

  const newPass = result.data.newPassword || result.data.password;
  if (result.data.resetPassword || newPass) {
    tempPassword = newPass || generateTempPassword();
    updateData.passwordHash = await hashPassword(tempPassword);
    updateData.mustChangePassword = false;
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      employeeCode: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      updatedAt: true,
    },
  });

  await logAudit({
    actorId: session.user.id,
    action: "UPDATE_EMPLOYEE",
    targetId: id,
    oldValue,
    newValue: result.data,
  });

  return apiSuccess({ employee: updated, ...(tempPassword ? { tempPassword } : {}) });
}

// Support PUT alias for frontend compatibility
export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  return PATCH(req, ctx);
}

// Support DELETE employee
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void req;

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return apiError("User not found", 404);

  if (user.id === session.user.id) {
    return apiError("You cannot delete your own account", 400);
  }

  // Delete all relations in a transaction to satisfy foreign key constraints
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId: id } }),
    prisma.attendance.deleteMany({ where: { userId: id } }),
    prisma.leaveRequest.deleteMany({ where: { userId: id } }),
    prisma.leaveRequest.updateMany({ where: { reviewedById: id }, data: { reviewedById: null } }),
    prisma.auditLog.deleteMany({ where: { actorId: id } }),
    prisma.auditLog.deleteMany({ where: { targetId: id } }),
    prisma.user.delete({ where: { id } }),
  ]);

  await logAudit({
    actorId: session.user.id,
    action: "DELETE_EMPLOYEE",
    targetId: id,
    oldValue: { employeeCode: user.employeeCode, name: user.name, role: user.role },
  });

  return apiSuccess({ message: `Employee ${user.employeeCode} deleted successfully` });
}
