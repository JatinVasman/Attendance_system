import { findOpenShift } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok } from "@/lib/http";
import { classifyShift } from "@/lib/policy";
import { getPolicy } from "@/lib/settings";
import { formatMinutes, minutesBetween, todayIST } from "@/lib/time";

export const POST = handler(async () => {
  const { user } = await requireEmployee();
  const now = new Date();

  const open = await findOpenShift(user.id, now);
  if (!open?.checkIn) {
    const today = await prisma.attendance.findUnique({
      where: { userId_attendanceDate: { userId: user.id, attendanceDate: todayIST(now) } },
    });
    throw new HttpError(409, today?.checkOut ? "You have already checked out today" : "You have not checked in today");
  }

  const minutes = minutesBetween(open.checkIn, now);
  // Only reclassify a plain shift: a half-day leave or an admin's decision stands.
  const status = open.status === "PRESENT" ? classifyShift(minutes, await getPolicy()) : open.status;

  const { count } = await prisma.attendance.updateMany({
    where: { id: open.id, checkOut: null },
    data: { checkOut: now, status },
  });
  if (count === 0) throw new HttpError(409, "You have already checked out today");

  const attendance = await prisma.attendance.findUniqueOrThrow({ where: { id: open.id } });
  return ok({ attendance, minutes, formatted: formatMinutes(minutes) });
});
