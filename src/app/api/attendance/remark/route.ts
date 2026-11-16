import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getISTDate } from "@/lib/timezone";
import { getSetting } from "@/lib/settings";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const remarkSchema = z.object({
  remark: z.string().min(1).max(1000),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  if (session.user.role !== "EMPLOYEE") {
    return apiError("Only employees can submit remarks", 403);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request");
  }

  const result = remarkSchema.safeParse(body);
  if (!result.success) return apiError("Remark must be 1-1000 characters");

  const userId = session.user.id;
  const attendanceDate = getISTDate();
  const now = new Date();

  // Check deadline
  const deadlineHour = parseInt((await getSetting("remarkDeadlineHour")) || "21");
  const istHour = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).getHours();
  if (istHour >= deadlineHour) {
    return apiError(`Remark submission deadline (${deadlineHour}:00 IST) has passed`);
  }

  const attendance = await prisma.attendance.upsert({
    where: { userId_attendanceDate: { userId, attendanceDate } },
    update: { remark: result.data.remark, remarkUpdatedAt: now },
    create: {
      userId,
      attendanceDate,
      remark: result.data.remark,
      remarkUpdatedAt: now,
      status: "PENDING_REVIEW",
    },
  });

  return apiSuccess({ attendance });
}
