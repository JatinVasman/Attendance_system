import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getISTDate, calculateDuration } from "@/lib/timezone";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET() {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }

  // Suppress unused variable warning
  void session;

  const today = getISTDate();
  const [year, month] = today.split("-");
  const monthStart = `${year}-${month}-01`;
  const monthEnd = `${year}-${month}-31`;

  const [totalEmployees, todayAttendances, pendingLeaves, monthlyAttendances] = await Promise.all([
    prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
    prisma.attendance.findMany({
      where: { attendanceDate: today },
      include: { user: { select: { id: true, employeeCode: true, name: true } } },
    }),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
    prisma.attendance.findMany({
      where: { attendanceDate: { gte: monthStart, lte: monthEnd }, status: "PRESENT" },
    }),
  ]);

  const presentToday = todayAttendances.filter((a) => a.status === "PRESENT" || a.checkIn).length;
  const checkedOut = todayAttendances.filter((a) => a.checkOut).length;
  const currentlyWorking = todayAttendances.filter((a) => a.checkIn && !a.checkOut).length;
  const onLeave = todayAttendances.filter((a) => a.status === "LEAVE").length;

  const totalMonthlyMinutes = monthlyAttendances.reduce((acc, a) => {
    if (a.checkIn && a.checkOut) return acc + calculateDuration(a.checkIn, a.checkOut).totalMinutes;
    return acc;
  }, 0);

  return apiSuccess({
    overview: {
      totalEmployees,
      presentToday,
      absentToday: totalEmployees - presentToday - onLeave,
      onLeave,
      currentlyWorking,
      checkedOut,
      pendingLeaves,
      totalMonthlyHours: Math.floor(totalMonthlyMinutes / 60),
    },
    todayAttendances: todayAttendances.map((a) => ({
      ...a,
      duration: a.checkIn && a.checkOut ? calculateDuration(a.checkIn, a.checkOut) : null,
    })),
  });
}
