import { findOpenShift } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, isUniqueViolation, ok } from "@/lib/http";
import { minutesBetween, todayIST } from "@/lib/time";
import { stopTimer } from "@/lib/work-session-store";
import { MAX_SESSION_HOURS } from "@/lib/work-sessions";

export const POST = handler(async () => {
  const { user } = await requireEmployee();
  const now = new Date();
  const attendanceDate = todayIST(now);
  const key = { userId: user.id, attendanceDate };

  const open = await findOpenShift(user.id, now);
  if (open && open.attendanceDate !== attendanceDate) {
    throw new HttpError(409, "Check out of your previous shift first");
  }

  // Create first, then fall back to filling an empty record. Either write only succeeds once,
  // so a double tap can never overwrite the original check-in time.
  try {
    await prisma.attendance.create({ data: { ...key, checkIn: now, status: "PRESENT" } });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.attendance.findUniqueOrThrow({ where: { userId_attendanceDate: key } });
    const { count } = await prisma.attendance.updateMany({
      where: { ...key, checkIn: null },
      // An approved half-day leave stays a half day.
      data: { checkIn: now, status: existing.status === "HALF_DAY" ? "HALF_DAY" : "PRESENT" },
    });
    if (count === 0) throw new HttpError(409, "You have already checked in today");
  }

  // The shift takes over from here, so the same time is not counted twice. A timer that was
  // clearly forgotten is left for the employee to sort out on the Extra hours page.
  const timer = await prisma.workTimer.findUnique({ where: { userId: user.id } });
  if (timer && minutesBetween(timer.startedAt, now) <= MAX_SESSION_HOURS * 60) await stopTimer(user.id, now);

  const attendance = await prisma.attendance.findUniqueOrThrow({ where: { userId_attendanceDate: key } });
  return ok({ attendance });
});
