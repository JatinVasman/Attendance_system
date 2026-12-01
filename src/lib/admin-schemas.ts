import { z } from "zod";
import { HttpError } from "./http";
import { ATTENDANCE_STATUSES } from "./policy";
import { addDays, istDateOf, todayIST } from "./time";

const instant = z.iso.datetime({ offset: true, message: "Invalid time" }).nullable().optional();

export const attendanceFields = {
  checkIn: instant,
  checkOut: instant,
  status: z.enum(ATTENDANCE_STATUSES),
  remark: z.string().trim().max(1000, "Remark is limited to 1000 characters").nullable().optional(),
  reason: z.string().trim().min(1, "A reason is required").max(500),
};

/** Guards the final state of a record, whichever fields an admin happened to change. */
export function assertValidShift(shift: {
  attendanceDate: string;
  checkIn: Date | null;
  checkOut: Date | null;
  status: string;
}) {
  const { attendanceDate, checkIn, checkOut, status } = shift;
  if (checkOut && !checkIn) throw new HttpError(400, "A check-out needs a check-in");
  if (checkIn && istDateOf(checkIn) !== attendanceDate) {
    throw new HttpError(400, "Check-in must fall on the attendance date");
  }
  if (checkIn && checkOut) {
    if (checkOut <= checkIn) throw new HttpError(400, "Check-out must be after check-in");
    if (istDateOf(checkOut) > addDays(attendanceDate, 1)) {
      throw new HttpError(400, "Check-out must be within a day of check-in");
    }
  }
  if (attendanceDate > todayIST() && (checkIn || ["PRESENT", "ABSENT", "PENDING_REVIEW"].includes(status))) {
    throw new HttpError(400, "Future dates can only be marked as leave, half day, holiday or weekly off");
  }
}
