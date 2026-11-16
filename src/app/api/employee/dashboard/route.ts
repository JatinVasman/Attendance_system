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
  const today = getISTDate();
  const [year, month] = today.split("-");
  const monthStart = `${year}-${month}-01`;
  const monthEnd = `${year}-${month}-31`;

  const [todayAttendance, monthlyAttendances, pendingLeaves, upcomingHolidays] = await Promise.all([
    prisma.attendance.findUnique({
      where: { userId_attendanceDate: { userId, attendanceDate: today } },
    }),
    prisma.attendance.findMany({
      where: { userId, attendanceDate: { gte: monthStart, lte: monthEnd } },
    }),
    prisma.leaveRequest.findMany({
      where: { userId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.holiday.findMany({
      where: { date: { gte: today } },
      orderBy: { date: "asc" },
      take: 5,
    }),
  ]);

  let todayDuration = null;
  if (todayAttendance?.checkIn) {
    const end = todayAttendance.checkOut || new Date();
    const { hours, minutes, totalMinutes } = calculateDuration(todayAttendance.checkIn, end);
    todayDuration = { hours, minutes, totalMinutes, formatted: formatDuration(hours, minutes) };
  }

  const presentDays = monthlyAttendances.filter((a) => a.status === "PRESENT").length;
  const totalMonthlyMinutes = monthlyAttendances.reduce((acc, a) => {
    if (a.checkIn && a.checkOut) {
      return acc + calculateDuration(a.checkIn, a.checkOut).totalMinutes;
    }
    return acc;
  }, 0);

  return apiSuccess({
    today: { attendance: todayAttendance, duration: todayDuration, date: today },
    monthly: {
      presentDays,
      totalHours: Math.floor(totalMonthlyMinutes / 60),
      totalMinutes: totalMonthlyMinutes % 60,
    },
    pendingLeaves,
    upcomingHolidays,
    user: {
      id: session.user.id,
      name: session.user.name,
      employeeCode: session.user.employeeCode,
      mustChangePassword: session.user.mustChangePassword,
    },
  });
}
