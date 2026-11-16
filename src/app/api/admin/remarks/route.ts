import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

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
  const userId = searchParams.get("userId");
  const search = searchParams.get("search");
  const month = searchParams.get("month");

  const where: Record<string, unknown> = { remark: { not: null } };
  if (date) where.attendanceDate = date;
  if (month) where.attendanceDate = { gte: `${month}-01`, lte: `${month}-31` };
  if (userId) where.userId = userId;
  if (search) where.remark = { contains: search };

  const remarks = await prisma.attendance.findMany({
    where,
    include: { user: { select: { id: true, employeeCode: true, name: true } } },
    orderBy: [{ attendanceDate: "desc" }, { remarkUpdatedAt: "desc" }],
    take: 100,
  });

  return apiSuccess({ remarks });
}
