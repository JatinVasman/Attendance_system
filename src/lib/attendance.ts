import { prisma } from "./db";
import {
  deriveDay,
  MAX_SHIFT_HOURS,
  type Day,
  type HolidayLike,
  type Policy,
} from "./policy";
import { eachDate, istDateOf } from "./time";

/**
 * The shift an employee is currently in. Looks past midnight so a night shift started
 * yesterday can still be checked out today.
 */
export async function findOpenShift(userId: string, now: Date) {
  return prisma.attendance.findFirst({
    where: {
      userId,
      checkIn: { gt: new Date(now.getTime() - MAX_SHIFT_HOURS * 3_600_000) },
      checkOut: null,
    },
    orderBy: { checkIn: "desc" },
  });
}

export async function loadHolidays(start: string, end: string): Promise<Map<string, HolidayLike>> {
  const holidays = await prisma.holiday.findMany({ where: { date: { gte: start, lte: end } } });
  return new Map(holidays.map((h) => [h.date, h]));
}

export interface EmployeeDays {
  user: { id: string; employeeCode: string; name: string };
  days: Day[];
}

/** Every calendar day in the range for each employee, with gaps filled in from the office rules. */
export async function loadDays(options: {
  start: string;
  end: string;
  policy: Policy;
  now: Date;
  userId?: string;
  /** Former employees to list even if they have no attendance in the range. */
  alsoInclude?: ReadonlySet<string>;
}): Promise<EmployeeDays[]> {
  const { start, end, policy, now, userId, alsoInclude } = options;
  const range = { gte: start, lte: end };

  const [users, records, holidays, sessions] = await Promise.all([
    prisma.user.findMany({
      where: userId ? { id: userId } : { role: "EMPLOYEE" },
      select: { id: true, employeeCode: true, name: true, isActive: true, createdAt: true },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.attendance.findMany({
      where: { attendanceDate: range, ...(userId ? { userId } : {}) },
    }),
    loadHolidays(start, end),
    prisma.workSession.findMany({
      where: { date: range, ...(userId ? { userId } : {}) },
      orderBy: { startAt: "asc" },
    }),
  ]);

  const byUser = new Map<string, Map<string, (typeof records)[number]>>();
  for (const record of records) {
    if (!byUser.has(record.userId)) byUser.set(record.userId, new Map());
    byUser.get(record.userId)!.set(record.attendanceDate, record);
  }

  const sessionKey = (id: string, date: string) => `${id} ${date}`;
  const sessionsByDay = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const key = sessionKey(session.userId, session.date);
    sessionsByDay.set(key, [...(sessionsByDay.get(key) ?? []), session]);
  }
  const usersWithSessions = new Set(sessions.map((s) => s.userId));

  const dates = eachDate(start, end);
  return users
    .filter((user) => user.isActive || user.id === userId || byUser.has(user.id) || usersWithSessions.has(user.id) || alsoInclude?.has(user.id))
    .map((user) => ({
      user: { id: user.id, employeeCode: user.employeeCode, name: user.name },
      days: dates
        // A deactivated employee is not absent on days they no longer work here.
        .filter(
          (date) =>
            user.isActive || byUser.get(user.id)?.has(date) || sessionsByDay.has(sessionKey(user.id, date))
        )
        .map((date) =>
          deriveDay({
            date,
            record: byUser.get(user.id)?.get(date),
            holiday: holidays.get(date),
            sessions: sessionsByDay.get(sessionKey(user.id, date)),
            policy,
            joinedOn: istDateOf(user.createdAt),
            now,
          })
        ),
    }));
}
