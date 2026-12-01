import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateEmployeeCode, generateTempPassword } from "@/lib/employee-id";
import { handler, ok, HttpError, pageArgs, pageMeta, pageSchema, parseBody, parseQuery, passwordSchema } from "@/lib/http";
import { hashPassword } from "@/lib/password";

const listSchema = pageSchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

const select = {
  id: true,
  employeeCode: true,
  name: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  createdAt: true,
} as const;

export const GET = handler(async (req) => {
  await requireAdmin();
  const { search, role, isActive, ...page } = parseQuery(req, listSchema);
  const where = {
    role,
    isActive: isActive ? isActive === "true" : undefined,
    ...(search ? { OR: [{ name: { contains: search } }, { employeeCode: { contains: search } }] } : {}),
  };
  const [employees, total] = await Promise.all([
    prisma.user.findMany({ where, select, orderBy: { employeeCode: "asc" }, ...pageArgs(page) }),
    prisma.user.count({ where }),
  ]);
  return ok({ employees, ...pageMeta(total, page) });
});

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,20}$/, "Use 2–20 letters, digits, hyphens or underscores for the code")
    .optional(),
  password: passwordSchema.optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]).default("EMPLOYEE"),
});

export const POST = handler(async (req) => {
  const { user: admin } = await requireAdmin();
  const body = await parseBody(req, createSchema);
  const employeeCode = body.employeeCode ?? (await generateEmployeeCode());
  const tempPassword = body.password ?? generateTempPassword();

  if (await prisma.user.findUnique({ where: { employeeCode } })) {
    throw new HttpError(409, `Employee code ${employeeCode} already exists`);
  }

  const passwordHash = await hashPassword(tempPassword);
  const employee = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { employeeCode, name: body.name, role: body.role, passwordHash, mustChangePassword: true },
      select,
    });
    await logAudit(
      {
        actorId: admin.id,
        action: "CREATE_EMPLOYEE",
        targetId: created.id,
        newValue: { employeeCode, name: body.name, role: body.role },
      },
      tx
    );
    return created;
  });
  return ok({ employee, tempPassword }, 201);
});
