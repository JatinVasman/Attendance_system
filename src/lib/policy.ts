/**
 * Attendance rules. Pure and isomorphic: every number shown in a dashboard, calendar or
 * export is produced here, so they can never disagree with each other.
 */
import { istDateOf, minutesBetween, minutesOfDayIST, parseClock, weekdayOf } from "./time";

export const ATTENDANCE_STATUSES = [
  "PRESENT",
  "HALF_DAY",
  "ABSENT",
  "LEAVE",
  "HOLIDAY",
  "WEEKLY_OFF",
  "PENDING_REVIEW",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** Stored statuses plus the ones derived for days that have no record. */
export type DayStatus = AttendanceStatus | "NOT_MARKED" | "UPCOMING" | "NOT_JOINED";

/** A forgotten check-out can be closed by the employee for this long; afterwards an admin must fix it. */
export const MAX_SHIFT_HOURS = 16;

// ---- Settings -----------------------------------------------------------

export const SETTING_DEFAULTS = {
  officeName: "My Office",
  officeStartTime: "10:00",
  officeEndTime: "18:00",
  weeklyOffDays: "0",
  lateGraceMinutes: "15",
  halfDayHours: "4",
  fullDayHours: "7",
  remarkDeadlineHour: "24",
  autoStatusEnabled: "true",
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type RawSettings = Record<SettingKey, string>;

export interface Policy {
  officeName: string;
  officeStartTime: string;
  officeEndTime: string;
  weeklyOffDays: number[];
  lateGraceMinutes: number;
  halfDayHours: number;
  fullDayHours: number;
  remarkDeadlineHour: number;
  autoStatusEnabled: boolean;
}

function num(value: string, fallback: string): number {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) ? parsed : Number(fallback);
}

export function parsePolicy(raw: Partial<Record<string, string>>): Policy {
  const s = { ...SETTING_DEFAULTS, ...raw } as RawSettings;
  return {
    officeName: s.officeName,
    officeStartTime: s.officeStartTime,
    officeEndTime: s.officeEndTime,
    weeklyOffDays: s.weeklyOffDays
      .split(",")
      .filter((d) => d.trim() !== "")
      .map(Number)
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    lateGraceMinutes: num(s.lateGraceMinutes, SETTING_DEFAULTS.lateGraceMinutes),
    halfDayHours: num(s.halfDayHours, SETTING_DEFAULTS.halfDayHours),
    fullDayHours: num(s.fullDayHours, SETTING_DEFAULTS.fullDayHours),
    remarkDeadlineHour: num(s.remarkDeadlineHour, SETTING_DEFAULTS.remarkDeadlineHour),
    autoStatusEnabled: s.autoStatusEnabled === "true",
  };
}

// ---- Rules --------------------------------------------------------------

/** Status for a completed shift. Anything shorter than a half day needs an admin's eyes. */
export function classifyShift(minutes: number, policy: Policy): AttendanceStatus {
  if (!policy.autoStatusEnabled || minutes >= policy.fullDayHours * 60) return "PRESENT";
  if (minutes >= policy.halfDayHours * 60) return "HALF_DAY";
  return "PENDING_REVIEW";
}

/** Minutes after office start, or 0 when within the grace period. */
export function lateMinutes(checkIn: Date | string, attendanceDate: string, policy: Policy): number {
  if (istDateOf(checkIn) !== attendanceDate) return 0;
  const late = minutesOfDayIST(checkIn) - parseClock(policy.officeStartTime);
  return late > policy.lateGraceMinutes ? late : 0;
}

export function isPastRemarkDeadline(now: Date, policy: Policy): boolean {
  return minutesOfDayIST(now) >= policy.remarkDeadlineHour * 60;
}

export interface RecordLike {
  id: string;
  attendanceDate: string;
  checkIn: Date | string | null;
  checkOut: Date | string | null;
  status: string;
  remark: string | null;
}

export interface HolidayLike {
  date: string;
  name: string;
  type: string;
}

/** Optional holidays are informational: the office is open. */
export function isOfficeClosed(date: string, holiday: HolidayLike | undefined, policy: Policy): boolean {
  return (holiday !== undefined && holiday.type === "PUBLIC") || policy.weeklyOffDays.includes(weekdayOf(date));
}

export interface SessionLike {
  startAt: Date | string;
  endAt: Date | string;
  description: string;
}

export interface Day {
  id: string | null;
  date: string;
  /** A day this employee should work: office open, and not before they joined. Leave days count. */
  expected: boolean;
  status: DayStatus;
  holidayName: string | null;
  checkIn: string | null;
  checkOut: string | null;
  minutes: number;
  lateBy: number;
  missingCheckOut: boolean;
  remark: string | null;
  /** Employee-entered work outside the shift. Kept apart from minutes, and never changes the status. */
  extraMinutes: number;
  extraWork: { startAt: string; endAt: string; description: string }[];
}

const iso = (value: Date | string | null) => (value instanceof Date ? value.toISOString() : value);

export function deriveDay(input: {
  date: string;
  record?: RecordLike;
  holiday?: HolidayLike;
  sessions?: SessionLike[];
  policy: Policy;
  joinedOn: string;
  now: Date;
}): Day {
  const { date, record, holiday, sessions = [], policy, joinedOn, now } = input;
  const today = istDateOf(now);

  let status: DayStatus;
  if (record) status = record.status as AttendanceStatus;
  else if (holiday?.type === "PUBLIC") status = "HOLIDAY";
  else if (policy.weeklyOffDays.includes(weekdayOf(date))) status = "WEEKLY_OFF";
  else if (date < joinedOn) status = "NOT_JOINED";
  else if (date > today) status = "UPCOMING";
  else if (date === today) status = "NOT_MARKED";
  else status = "ABSENT";

  const checkIn = record?.checkIn ?? null;
  const checkOut = record?.checkOut ?? null;

  return {
    id: record?.id ?? null,
    date,
    expected:
      !isOfficeClosed(date, holiday, policy) && !["NOT_JOINED", "HOLIDAY", "WEEKLY_OFF"].includes(status),
    status,
    holidayName: holiday?.name ?? null,
    checkIn: iso(checkIn),
    checkOut: iso(checkOut),
    minutes: checkIn && checkOut ? minutesBetween(checkIn, checkOut) : 0,
    lateBy: checkIn && status === "PRESENT" ? lateMinutes(checkIn, date, policy) : 0,
    missingCheckOut: Boolean(
      checkIn && !checkOut && minutesBetween(checkIn, now) >= MAX_SHIFT_HOURS * 60
    ),
    remark: record?.remark ?? null,
    extraMinutes: sessions.reduce((sum, s) => sum + minutesBetween(s.startAt, s.endAt), 0),
    extraWork: sessions.map((s) => ({
      startAt: new Date(s.startAt).toISOString(),
      endAt: new Date(s.endAt).toISOString(),
      description: s.description,
    })),
  };
}

export interface Summary {
  /** Days that should be worked, including ones still to come. */
  workingDays: number;
  /** Days actually worked; a half day is 0.5. Can exceed workingDays when off days are worked. */
  daysWorked: number;
  present: number;
  halfDays: number;
  absent: number;
  leave: number;
  pendingReview: number;
  late: number;
  missingCheckOuts: number;
  minutes: number;
  extraMinutes: number;
  averageMinutes: number;
  /** Percentage of expected days attended so far; half days count as half. */
  attendanceRate: number;
}

export function summarize(days: Day[]): Summary {
  const count = (status: DayStatus) => days.filter((d) => d.status === status).length;
  const present = count("PRESENT");
  const halfDays = count("HALF_DAY");
  const absent = count("ABSENT");
  const leave = count("LEAVE");
  const pendingReview = count("PENDING_REVIEW");
  const worked = days.filter((d) => d.minutes > 0);
  const minutes = worked.reduce((sum, d) => sum + d.minutes, 0);
  const expected = present + halfDays + absent + leave + pendingReview;

  return {
    workingDays: days.filter((d) => d.expected).length,
    daysWorked: present + halfDays / 2,
    present,
    halfDays,
    absent,
    leave,
    pendingReview,
    late: days.filter((d) => d.lateBy > 0).length,
    missingCheckOuts: days.filter((d) => d.missingCheckOut).length,
    minutes,
    extraMinutes: days.reduce((sum, d) => sum + d.extraMinutes, 0),
    averageMinutes: worked.length ? Math.round(minutes / worked.length) : 0,
    attendanceRate: expected ? Math.round(((present + halfDays / 2) / expected) * 100) : 0,
  };
}
