import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET(req: NextRequest) {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month"); // YYYY-MM
  const page = parseInt(searchParams.get("page") || "1");
  const limit = Math.min(parseInt(searchParams.get("limit") || "31"), 100);
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = { userId: session.user.id };
  if (month) {
    where.attendanceDate = { gte: `${month}-01`, lte: `${month}-31` };
  }

  const [records, total] = await Promise.all([
    prisma.attendance.findMany({
      where,
      orderBy: { attendanceDate: "desc" },
      skip,
      take: limit,
    }),
    prisma.attendance.count({ where }),
  ]);

  return apiSuccess({ records, total, page, limit });
}
