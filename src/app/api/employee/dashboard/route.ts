import { findOpenShift, loadDays } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";
import { isPastRemarkDeadline, summarize } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { currentMonthIST, monthBounds, todayIST } from "@/lib/time";

export const GET = handler(async () => {
  const { user } = await requireEmployee();
  const now = new Date();
  const today = todayIST(now);
  const policy = await getPolicy();

  const [attendance, openShift, [month], pendingLeaves, upcomingLeaves, holidays] = await Promise.all([
    prisma.attendance.findUnique({
      where: { userId_attendanceDate: { userId: user.id, attendanceDate: today } },
    }),
    findOpenShift(user.id, now),
    loadDays({ ...monthBounds(currentMonthIST(now)), policy, now, userId: user.id }),
    prisma.leaveRequest.findMany({
      where: { userId: user.id, status: "PENDING" },
      orderBy: { startDate: "asc" },
      take: 5,
    }),
    prisma.leaveRequest.findMany({
      where: { userId: user.id, status: "APPROVED", endDate: { gte: today } },
      orderBy: { startDate: "asc" },
      take: 5,
    }),
    prisma.holiday.findMany({ where: { date: { gte: today } }, orderBy: { date: "asc" }, take: 5 }),
  ]);

  const shift = openShift ?? attendance;
  const overnight = openShift !== null && openShift.attendanceDate !== today;
  return ok({
    date: today,
    now: now.toISOString(),
    shift,
    remarkRecord: overnight ? openShift : attendance,
    todayStatus: month.days.find((d) => d.date === today)?.status ?? "NOT_MARKED",
    missingCheckOuts: month.days.filter((d) => d.missingCheckOut).map((d) => d.date),
    summary: summarize(month.days),
    pendingLeaves,
    upcomingLeaves,
    holidays,
    policy: {
      officeStartTime: policy.officeStartTime,
      officeEndTime: policy.officeEndTime,
      fullDayHours: policy.fullDayHours,
      remarkDeadlineHour: policy.remarkDeadlineHour,
      remarkClosed: !overnight && isPastRemarkDeadline(now, policy),
    },
  });
});
