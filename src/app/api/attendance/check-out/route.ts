import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getISTDate, calculateDuration, formatDuration } from "@/lib/timezone";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";

export async function POST() {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  if (session.user.role !== "EMPLOYEE") {
    return apiError("Only employees can check out", 403);
  }

  const userId = session.user.id;
  const attendanceDate = getISTDate();

  const existing = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId, attendanceDate } },
  });

  if (!existing) return apiError("No check-in found for today");
  if (!existing.checkIn) return apiError("You have not checked in today");
  if (existing.checkOut) return apiError("You have already checked out today");

  const now = new Date();
  const { hours, minutes, totalMinutes } = calculateDuration(existing.checkIn, now);

  const attendance = await prisma.attendance.update({
    where: { id: existing.id },
    data: { checkOut: now },
  });

  return apiSuccess({
    attendance,
    duration: { hours, minutes, totalMinutes, formatted: formatDuration(hours, minutes) },
  });
}
