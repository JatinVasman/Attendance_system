import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getISTDate } from "@/lib/timezone";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";

export async function POST() {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  if (session.user.role !== "EMPLOYEE") {
    return apiError("Only employees can check in", 403);
  }

  if (!session.user.isActive) {
    return apiError("Account is deactivated", 403);
  }

  const userId = session.user.id;
  const attendanceDate = getISTDate();
  const now = new Date();

  const existing = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId, attendanceDate } },
  });

  if (existing?.checkIn) {
    return apiError("You have already checked in today");
  }

  const attendance = await prisma.attendance.upsert({
    where: { userId_attendanceDate: { userId, attendanceDate } },
    update: { checkIn: now, status: "PRESENT" },
    create: {
      userId,
      attendanceDate,
      checkIn: now,
      status: "PRESENT",
    },
  });

  return apiSuccess({ attendance });
}
