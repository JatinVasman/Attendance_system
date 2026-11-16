import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getISTDate, calculateDuration, formatDuration } from "@/lib/timezone";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET() {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  const userId = session.user.id;
  const attendanceDate = getISTDate();

  const attendance = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId, attendanceDate } },
  });

  let duration = null;
  if (attendance?.checkIn) {
    const endTime = attendance.checkOut || new Date();
    const { hours, minutes, totalMinutes } = calculateDuration(attendance.checkIn, endTime);
    duration = { hours, minutes, totalMinutes, formatted: formatDuration(hours, minutes) };
  }

  return apiSuccess({ attendance, duration, date: attendanceDate });
}
