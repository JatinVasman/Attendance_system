import { loadDays } from "@/lib/attendance";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";
import { getPolicy } from "@/lib/settings";
import { addDays, todayIST } from "@/lib/time";

const TREND_DAYS = 14;

export const GET = handler(async () => {
  await requireAdmin();
  const now = new Date();
  const today = todayIST(now);
  const policy = await getPolicy();

  const [employees, pendingLeaves, pendingLeaveCount] = await Promise.all([
    loadDays({ start: addDays(today, 1 - TREND_DAYS), end: today, policy, now }),
    prisma.leaveRequest.findMany({
      where: { status: "PENDING" },
      include: { user: { select: { employeeCode: true, name: true } } },
      orderBy: { startDate: "asc" },
      take: 5,
    }),
    prisma.leaveRequest.count({ where: { status: "PENDING" } }),
  ]);

  const roster = employees.flatMap(({ user, days }) => {
    const day = days.find((d) => d.date === today);
    return day ? [{ user, day }] : [];
  });
  // A night shift that began yesterday is still in progress.
  const overnight = employees.filter(({ days }) =>
    days.some((d) => d.date === addDays(today, -1) && d.checkIn && !d.checkOut && !d.missingCheckOut)
  ).length;

  const trend = Array.from({ length: TREND_DAYS }, (_, i) => {
    const date = addDays(today, i + 1 - TREND_DAYS);
    const entries = employees.flatMap(({ days }) => days.filter((d) => d.date === date));
    const attended = entries.filter((d) => d.checkIn || d.status === "PRESENT" || d.status === "HALF_DAY").length;
    const closed = entries.length > 0 && entries.every((d) => ["HOLIDAY", "WEEKLY_OFF", "NOT_JOINED"].includes(d.status));
    return { date, attended, closed };
  });

  const missing = employees.flatMap(({ user, days }) =>
    days.filter((d) => d.missingCheckOut).map((d) => ({ user, date: d.date }))
  );

  return ok({
    date: today,
    overview: {
      totalEmployees: roster.length,
      checkedIn: roster.filter(({ day }) => day.checkIn).length,
      currentlyWorking: roster.filter(({ day }) => day.checkIn && !day.checkOut).length + overnight,
      late: roster.filter(({ day }) => day.lateBy > 0).length,
      onLeave: roster.filter(({ day }) => day.status === "LEAVE").length,
      notIn: roster.filter(({ day }) => !day.checkIn && ["NOT_MARKED", "ABSENT", "PENDING_REVIEW"].includes(day.status)).length,
      pendingLeaves: pendingLeaveCount,
      missingCheckOuts: missing.length,
    },
    roster,
    trend,
    pendingLeaves,
    missingCheckOuts: missing,
  });
});
