import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const schema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveType: z.enum(["CASUAL", "SICK", "UNPAID", "HALF_DAY", "OTHER"]),
  reason: z.string().min(1).max(500),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  if (session.user.role !== "EMPLOYEE") return apiError("Forbidden", 403);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request");
  }

  const result = schema.safeParse(body);
  if (!result.success) return apiError(result.error.issues[0]?.message || "Validation failed");

  const { startDate, endDate, leaveType, reason } = result.data;
  if (startDate > endDate) return apiError("Start date must be before end date");

  const userId = session.user.id;

  // Check overlapping
  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ["PENDING", "APPROVED"] },
      OR: [{ startDate: { lte: endDate }, endDate: { gte: startDate } }],
    },
  });
  if (overlapping) return apiError("You already have a leave request for this period");

  const leave = await prisma.leaveRequest.create({
    data: { userId, startDate, endDate, leaveType, reason },
  });

  return apiSuccess({ leave }, 201);
}
