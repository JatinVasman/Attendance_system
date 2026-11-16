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
    isActive: z.boolean().optional(),
    resetPassword: z.boolean().optional(),
    newPassword: z.string().min(8).optional(),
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

  if (!employee || employee.role !== "EMPLOYEE") return apiError("Employee not found", 404);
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
  if (!employee || employee.role !== "EMPLOYEE") return apiError("Employee not found", 404);

  const oldValue = { name: employee.name, isActive: employee.isActive };
  const updateData: Record<string, unknown> = {};
  let tempPassword: string | undefined;

  if (result.data.name !== undefined) updateData.name = result.data.name;
  if (result.data.isActive !== undefined) updateData.isActive = result.data.isActive;
  if (result.data.resetPassword) {
    tempPassword = result.data.newPassword || generateTempPassword();
    updateData.passwordHash = await hashPassword(tempPassword);
    updateData.mustChangePassword = true;
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      employeeCode: true,
      name: true,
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
