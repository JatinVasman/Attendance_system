import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { generateEmployeeCode, generateTempPassword } from "@/lib/employee-id";
import { logAudit } from "@/lib/audit";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  employeeCode: z.string().optional(),
  tempPassword: z.string().optional(),
  password: z.string().optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]).optional().default("EMPLOYEE"),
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
  const search = searchParams.get("search") || "";
  const role = searchParams.get("role");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
  const skip = (page - 1) * limit;
  const isActive = searchParams.get("isActive");

  const where: Record<string, unknown> = {
    ...(role ? { role } : {}),
    ...(search ? { OR: [{ name: { contains: search } }, { employeeCode: { contains: search } }] } : {}),
    ...(isActive !== null && isActive !== undefined ? { isActive: isActive === "true" } : {}),
  };

  const [employees, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        employeeCode: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
      orderBy: { employeeCode: "asc" },
      skip,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;

  return apiSuccess({ employees, total, totalPages, page, limit });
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

  const { name, role } = result.data;
  const employeeCode = result.data.employeeCode || (await generateEmployeeCode());
  const initialPassword = result.data.password || result.data.tempPassword || generateTempPassword();

  const existing = await prisma.user.findUnique({ where: { employeeCode } });
  if (existing) return apiError(`Employee code ${employeeCode} already exists`);

  const passwordHash = await hashPassword(initialPassword);
  const employee = await prisma.user.create({
    data: {
      employeeCode,
      name,
      passwordHash,
      role,
      mustChangePassword: true,
    },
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

  await logAudit({
    actorId: session.user.id,
    action: "CREATE_EMPLOYEE",
    targetId: employee.id,
    newValue: { employeeCode, name, role },
  });

  return apiSuccess({ employee, tempPassword: initialPassword }, 201);
}
