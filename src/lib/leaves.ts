import { prisma } from "./db";
import { logAudit } from "./audit";
import { loadHolidays } from "./attendance";
import { HttpError } from "./http";
import { classifyShift, isOfficeClosed, type Policy } from "./policy";
import { eachDate, minutesBetween } from "./time";

export const LEAVE_TYPES = ["CASUAL", "SICK", "UNPAID", "HALF_DAY", "OTHER"] as const;
export const MAX_LEAVE_DAYS = 90;

/** Days in the range on which the office is open, i.e. the days a leave actually uses. */
export async function leaveWorkingDates(start: string, end: string, policy: Policy): Promise<string[]> {
  const holidays = await loadHolidays(start, end);
  return eachDate(start, end).filter((date) => !isOfficeClosed(date, holidays.get(date), policy));
}

interface Decision {
  leaveId: string;
  adminId: string;
  comment?: string;
}

async function getLeave(id: string) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave) throw new HttpError(404, "Leave request not found");
  return leave;
}

export async function reviewLeave(
  { leaveId, adminId, comment }: Decision,
  status: "APPROVED" | "REJECTED",
  policy: Policy
) {
  const leave = await getLeave(leaveId);
  const dates = status === "APPROVED" ? await leaveWorkingDates(leave.startDate, leave.endDate, policy) : [];
  const dayStatus = leave.leaveType === "HALF_DAY" ? "HALF_DAY" : "LEAVE";

  return prisma.$transaction(async (tx) => {
    // Claiming on PENDING means two admins deciding at once cannot both win.
    const claimed = await tx.leaveRequest.updateMany({
      where: { id: leaveId, status: "PENDING" },
      data: { status, adminComment: comment, reviewedById: adminId, reviewedAt: new Date() },
    });
    if (claimed.count === 0) throw new HttpError(409, "This request has already been decided");

    if (dates.length > 0) {
      const existing = await tx.attendance.findMany({
        where: { userId: leave.userId, attendanceDate: { in: dates } },
        select: { attendanceDate: true },
      });
      const taken = new Set(existing.map((r) => r.attendanceDate));
      await tx.attendance.updateMany({
        where: {
          userId: leave.userId,
          attendanceDate: { in: dates },
          // Never turn a day that was actually worked into a full day of leave.
          ...(dayStatus === "LEAVE" ? { checkIn: null } : {}),
        },
        data: { status: dayStatus },
      });
      await tx.attendance.createMany({
        data: dates
          .filter((date) => !taken.has(date))
          .map((attendanceDate) => ({ userId: leave.userId, attendanceDate, status: dayStatus })),
      });
    }

    await logAudit(
      {
        actorId: adminId,
        action: `${status}_LEAVE`,
        targetId: leaveId,
        oldValue: { status: leave.status },
        newValue: { status, startDate: leave.startDate, endDate: leave.endDate },
        reason: comment,
      },
      tx
    );
    return tx.leaveRequest.findUniqueOrThrow({ where: { id: leaveId } });
  });
}

/** Withdraw an approved leave and put the attendance days it had marked back as they were. */
export async function revokeLeave({ leaveId, adminId, comment }: Decision, policy: Policy) {
  const leave = await getLeave(leaveId);
  const marked = leave.leaveType === "HALF_DAY" ? "HALF_DAY" : "LEAVE";
  const days = {
    userId: leave.userId,
    attendanceDate: { gte: leave.startDate, lte: leave.endDate },
    status: marked,
  };

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.leaveRequest.updateMany({
      where: { id: leaveId, status: "APPROVED" },
      data: { status: "CANCELLED", adminComment: comment, reviewedById: adminId, reviewedAt: new Date() },
    });
    if (claimed.count === 0) throw new HttpError(409, "Only approved leave can be revoked");

    await tx.attendance.deleteMany({ where: { ...days, checkIn: null, remark: null } });
    const kept = await tx.attendance.findMany({ where: days });
    for (const record of kept) {
      const status = !record.checkIn
        ? "PENDING_REVIEW"
        : record.checkOut
          ? classifyShift(minutesBetween(record.checkIn, record.checkOut), policy)
          : "PRESENT";
      await tx.attendance.update({ where: { id: record.id }, data: { status } });
    }

    await logAudit(
      {
        actorId: adminId,
        action: "CANCELLED_LEAVE",
        targetId: leaveId,
        oldValue: { status: leave.status },
        newValue: { status: "CANCELLED", startDate: leave.startDate, endDate: leave.endDate },
        reason: comment,
      },
      tx
    );
    return tx.leaveRequest.findUniqueOrThrow({ where: { id: leaveId } });
  });
}
