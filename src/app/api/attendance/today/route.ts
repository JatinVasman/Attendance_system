import { findOpenShift } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";
import { minutesBetween, todayIST } from "@/lib/time";

export const GET = handler(async () => {
  const { user } = await requireEmployee();
  const now = new Date();
  const date = todayIST(now);
  const attendance = await prisma.attendance.findUnique({
    where: { userId_attendanceDate: { userId: user.id, attendanceDate: date } },
  });
  const shift = (await findOpenShift(user.id, now)) ?? attendance;
  const minutes = shift?.checkIn ? minutesBetween(shift.checkIn, shift.checkOut ?? now) : 0;
  return ok({ date, attendance, shift, minutes });
});
